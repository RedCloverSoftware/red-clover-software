import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { SESv2Client } from '@aws-sdk/client-sesv2';
import { clientRequest, productionEnvironment, reservationStore } from './helpers.mjs';

productionEnvironment();
const { contactOptions, handleContact } = await import('../src/contact/handler.ts');
let now = Date.UTC(2031, 0, 1);
let sends;
let destroyed;
let loads;
let payload;
let assessments;
let sequence = 0;
const visitor = { name: 'José O’Neill', email: 'visitor@example.test', company: 'Example Studio', message: 'We would like help rebuilding our company website.', source: '/services/web-apps', website: '' };

beforeEach(t => {
  productionEnvironment();
  now += 86_400_000;
  t.mock.method(Date, 'now', () => now);
  sends = [];
  destroyed = 0;
  loads = 0;
  payload = {
    ...reservationStore(),
    async findGlobal(options) {
      assert.deepEqual(options, { slug: 'contact-settings', depth: 0, overrideAccess: true });
      return { enabled: true, senderEmail: 'contact@example.test', recipientEmail: 'private@example.test' };
    },
  };
  assessments = [];
  t.mock.method(globalThis, 'fetch', async (url, options) => {
    assessments.push({ url, options });
    return Response.json({ tokenProperties: { valid: true, action: 'contact_submit', hostname: 'example.test', createTime: new Date(now).toISOString() }, riskAnalysis: { score: 0.9 } });
  });
  t.mock.method(SESv2Client.prototype, 'send', async function (command, options) {
    sends.push({ input: command.input, maxAttempts: await this.config.maxAttempts(), signal: options.abortSignal });
    return { MessageId: 'fake-transport-receipt' };
  });
  t.mock.method(SESv2Client.prototype, 'destroy', () => { destroyed++; });
});

const load = async () => { loads++; return payload; };
function request(fields = visitor, headers = {}, body) {
  return clientRequest('203.0.113.10', 'https://cms.example.test/api/contact', {
    method: 'POST', body: body ?? new URLSearchParams({ recaptchaToken: `synthetic-fresh-token-${++sequence}`, ...fields }).toString(),
    headers: { origin: 'https://example.test', accept: 'application/json', 'content-type': 'application/x-www-form-urlencoded', ...headers },
  });
}

test('a verified enquiry sends one branded multipart email with fixed private headers and visitor Reply-To', async () => {
  const response = await handleContact(request(), load);
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.ok, true);
  assert.equal(result.deliveryAccepted, true);
  assert.equal(sends.length, 1);
  assert.equal(loads, 1);
  assert.equal(destroyed, 1);
  assert.equal(sends[0].maxAttempts, 1);
  assert.equal(sends[0].signal instanceof AbortSignal, true);
  assert.deepEqual(sends[0].input.Destination, { ToAddresses: ['private@example.test'] });
  assert.deepEqual(sends[0].input.ReplyToAddresses, ['visitor@example.test']);
  assert.equal(sends[0].input.FromEmailAddress, 'contact@example.test');
  assert.deepEqual(Object.keys(sends[0].input.Content.Simple.Body), ['Text', 'Html']);
  assert.match(sends[0].input.Content.Simple.Body.Html.Data, /RED CLOVER SOFTWARE/);
  assert.match(sends[0].input.Content.Simple.Body.Html.Data, /We would like help rebuilding our company website\./);
  assert.equal(assessments.length, 1);
  assert.match(sends[0].input.Content.Simple.Body.Text.Data, /Page: https:\/\/example\.test\/services\/web-apps/);
  assert.equal(response.headers.get('access-control-allow-origin'), 'https://example.test');
  assert.equal(response.headers.get('access-control-allow-credentials'), null);
  assert.equal(response.headers.get('cache-control'), 'no-store');
});

test('foreign origins and honeypots never initialize Payload or send email', async () => {
  for (const origin of ['https://attacker.test', 'https://example.test.attacker.test', 'null', 'https://example.test/']) {
    const response = await handleContact(request(visitor, { origin }), load);
    assert.equal(response.status, 403, origin);
    assert.equal(response.headers.get('access-control-allow-origin'), null);
  }
  const bot = await handleContact(request({ ...visitor, website: 'filled by bot' }), load);
  assert.equal(bot.status, 200);
  assert.deepEqual(await bot.json(), { ok: true, message: 'Thanks — your message has been sent. We will reply by email.', deliveryAccepted: false });
  assert.equal(loads, 0);
  assert.equal(sends.length, 0);
  assert.equal(assessments.length, 0);
});

test('malformed, duplicate and undeclared fields are rejected before settings or quotas', async () => {
  const encoded = new URLSearchParams(visitor).toString();
  const cases = [
    ['name=Jos%C3%A9&email=broken%', 400],
    ['name=%C3%28', 400],
    [`${encoded}&email=other@example.test`, 400],
    [encoded.replace('website=', 'recipient=attacker@example.test'), 400],
    ['name', 400],
  ];
  for (const [body, status] of cases) assert.equal((await handleContact(request(visitor, {}, body), load)).status, status);
  assert.equal(loads, 0);
  assert.equal(sends.length, 0);
});

test('encoded/compressed input and oversized or mismatched body lengths fail before Payload', async () => {
  const cases = [
    [{ 'content-type': 'application/json' }, '{}', 415],
    [{ 'content-encoding': 'gzip' }, 'name=Example', 415],
    [{ 'content-length': '65537' }, 'name=Example', 413],
    [{ 'content-length': '-1' }, 'name=Example', 400],
    [{ 'content-length': '1' }, 'name=Example', 400],
    [{}, `message=${'a'.repeat(65537)}`, 413],
  ];
  for (const [headers, body, status] of cases) assert.equal((await handleContact(request(visitor, headers, body), load)).status, status);
  assert.equal(loads, 0);
  assert.equal(sends.length, 0);
});

test('header injection and invalid prose never reach delivery', async () => {
  for (const fields of [
    { ...visitor, email: 'visitor@example.test\r\nBcc: attacker@example.test' },
    { ...visitor, name: '<b>Visitor</b>' },
    { ...visitor, message: 'Hello' },
  ]) assert.equal((await handleContact(request(fields), load)).status, 400);
  assert.equal(loads, 0);
  assert.equal(sends.length, 0);
});

test('untrusted return paths cannot become external redirects or email markup', async () => {
  for (const source of ['//attacker.test', '/%2Fattacker.test', '/x/../admin', '<script>']) {
    now += 86_400_000;
    const response = await handleContact(request({ ...visitor, source }, { accept: 'text/html' }), load);
    assert.equal(response.status, 200);
    const html = await response.text();
    assert.match(html, /href="https:\/\/example\.test\/contact-us"/);
    assert.doesNotMatch(html, /attacker|<script>/);
    assert.match(sends.at(-1).input.Content.Simple.Body.Text.Data, /Page: https:\/\/example\.test\/contact-us/);
  }
});

test('missing delivery configuration and production capture fail closed', async () => {
  for (const mode of ['disabled', 'capture', 'unknown']) {
    process.env.CONTACT_DELIVERY_MODE = mode;
    assert.equal((await handleContact(request(), load)).status, 503);
  }
  assert.equal(loads, 0);
  assert.equal(sends.length, 0);
  process.env.CONTACT_DELIVERY_MODE = 'ses';
  process.env.CONTACT_SENDER_DOMAIN = 'other.test';
  assert.equal((await handleContact(request(), load)).status, 503);
  assert.equal(sends.length, 0);
});

test('quota rejection returns retry guidance and never sends a fourth email', async () => {
  for (let i = 0; i < 3; i++) assert.equal((await handleContact(request(), load)).status, 200);
  const response = await handleContact(request(), load);
  assert.equal(response.status, 429);
  assert.equal(response.headers.get('retry-after'), '900');
  assert.equal(sends.length, 3);
});

test('uncertain SES failure returns a generic error, does not retry, releases the slot and keeps PII out of logs', async t => {
  const error = new Error('visitor@example.test secret-message-body');
  const transport = t.mock.method(SESv2Client.prototype, 'send', async () => { throw error; });
  const logs = t.mock.method(console, 'error', () => {});
  for (let i = 0; i < 5; i++) {
    now += 86_400_000;
    const response = await handleContact(request(), load);
    assert.equal(response.status, 503);
    assert.doesNotMatch(await response.text(), /visitor@example|secret-message-body/);
  }
  assert.equal(transport.mock.calls.length, 5);
  assert.equal(destroyed, 5);
  assert.doesNotMatch(JSON.stringify(logs.mock.calls.map(call => call.arguments)), /visitor@example|secret-message-body/);
});

test('preflight allows only the configured public origin without credentials', () => {
  const good = contactOptions(new Request('https://cms.example.test/api/contact', { method: 'OPTIONS', headers: { origin: 'https://example.test' } }));
  assert.equal(good.status, 204);
  assert.equal(good.headers.get('access-control-allow-methods'), 'POST, OPTIONS');
  assert.equal(good.headers.get('access-control-allow-credentials'), null);
  assert.equal(contactOptions(new Request('https://cms.example.test/api/contact')).status, 403);
});

test('missing tokens and unsafe CAPTCHA configuration fail before private settings or provider work', async () => {
  assert.equal((await handleContact(request({ ...visitor, recaptchaToken: '' }), load)).status, 403);
  assert.equal((await handleContact(request({ ...visitor, recaptchaToken: 'x'.repeat(16_385) }), load)).status, 403);
  process.env.RECAPTCHA_MODE = 'disabled';
  assert.equal((await handleContact(request(), load)).status, 503);
  assert.equal(loads, 0);
  assert.equal(assessments.length, 0);
  assert.equal(sends.length, 0);
});

test('a rejected CAPTCHA never sends email or consumes the shared delivery budget', async t => {
  t.mock.method(globalThis, 'fetch', async () => Response.json({ tokenProperties: { valid: true, action: 'contact_submit', hostname: 'example.test', createTime: new Date(now).toISOString() }, riskAnalysis: { score: 0.1 } }));
  const response = await handleContact(request(), load);
  assert.equal(response.status, 403);
  assert.equal((await response.json()).deliveryAccepted, false);
  assert.equal(sends.length, 0);
  assert.ok([...payload.rows.values()].some(row => row.bucket.startsWith('captcha-hour:')));
  assert.ok([...payload.rows.values()].every(row => !/^(all|daily|client):/.test(row.bucket)));
});

test('provider outages and replayed tokens never reach delivery; retry needs a fresh token', async t => {
  const token = 'one-shared-single-use-synthetic-token';
  const transport = t.mock.method(globalThis, 'fetch', async () => { throw new Error('APIKEY-and-private-token-must-not-be-logged'); });
  const logs = t.mock.method(console, 'error', () => {});
  assert.equal((await handleContact(request({ ...visitor, recaptchaToken: token }), load)).status, 503);
  assert.equal((await handleContact(request({ ...visitor, recaptchaToken: token }), load)).status, 403);
  assert.equal(transport.mock.calls.length, 1);
  assert.equal(sends.length, 0);
  assert.equal(logs.mock.calls.length, 0);
  assert.ok([...payload.rows.values()].every(row => !row.key.includes(token)));
});

test('assessment admission is capped before network work without consuming delivery reservations', async t => {
  const transport = t.mock.method(globalThis, 'fetch', async () => Response.json({ tokenProperties: { valid: false, invalidReason: 'MALFORMED' }, riskAnalysis: { score: 0.9 } }));
  for (let index = 0; index < 6; index++) assert.equal((await handleContact(request(), load)).status, 403);
  assert.equal((await handleContact(request(), load)).status, 429);
  assert.equal(transport.mock.calls.length, 6);
  assert.equal(sends.length, 0);
  assert.ok([...payload.rows.values()].every(row => !/^(all|daily|client):/.test(row.bucket)));
});
