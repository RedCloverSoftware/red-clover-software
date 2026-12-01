import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { RecaptchaError, recaptchaConfiguration, validRecaptchaToken, verifyRecaptcha } from '../src/contact/recaptcha.ts';
import { productionEnvironment, clientRequest } from './helpers.mjs';

const now = Date.UTC(2031, 0, 1, 12);
const token = 'opaque-provider-token-not-a-real-key';
let calls;
const passed = () => ({ tokenProperties: { valid: true, hostname: 'example.test', action: 'contact_submit', createTime: new Date(now).toISOString() }, riskAnalysis: { score: 0.9 } });
beforeEach(t => {
  productionEnvironment();
  calls = [];
  t.mock.method(Date, 'now', () => now);
  t.mock.method(globalThis, 'fetch', async (url, options) => { calls.push({ url, options }); return Response.json(passed()); });
});
const rejects = kind => error => error instanceof RecaptchaError && error.kind === kind;

test('assessment pins project, site key and action; credentials are a header, never a URL or user-controlled payload', async () => {
  const configuration = recaptchaConfiguration();
  await verifyRecaptcha(token, 'https://example.test', configuration, clientRequest('192.0.2.1, 203.0.113.10:443', undefined, { headers: { 'user-agent': 'Synthetic Browser/1.0' } }));
  assert.equal(calls.length, 1);
  const { url, options } = calls[0];
  assert.equal(url, 'https://recaptchaenterprise.googleapis.com/v1/projects/red-clover-test/assessments');
  assert.equal(url.includes(configuration.apiKey), false);
  assert.equal(options.method, 'POST');
  assert.equal(options.redirect, 'error');
  assert.equal(options.cache, 'no-store');
  assert.equal(options.headers['X-Goog-Api-Key'], configuration.apiKey);
  assert.ok(options.signal instanceof AbortSignal);
  assert.deepEqual(JSON.parse(options.body), { event: { token, siteKey: configuration.siteKey, expectedAction: 'contact_submit', userIpAddress: '203.0.113.10', userAgent: 'Synthetic Browser/1.0' } });
});

test('no token configuration can disable verification for production or SES', () => {
  for (const changed of [
    { RECAPTCHA_MODE: 'disabled' }, { RECAPTCHA_MODE: 'optional' }, { RECAPTCHA_API_KEY: '' },
    { RECAPTCHA_SITE_KEY: '' }, { RECAPTCHA_PROJECT_ID: '../other-project' },
    { RECAPTCHA_MIN_SCORE: '0' }, { RECAPTCHA_MIN_SCORE: '0.05' }, { RECAPTCHA_MIN_SCORE: 'NaN' },
    { RECAPTCHA_MIN_SCORE: '1.1' }, { RECAPTCHA_MIN_SCORE: ' 0.5' },
    { RECAPTCHA_ALLOWED_HOSTNAMES: '*.example.test' }, { RECAPTCHA_ALLOWED_HOSTNAMES: 'example.test/path' },
    { RECAPTCHA_ALLOWED_HOSTNAMES: 'localhost' }, { RECAPTCHA_ALLOWED_HOSTNAMES: '127.0.0.1' },
    { RECAPTCHA_ALLOWED_HOSTNAMES: 'example.test,' },
  ]) assert.throws(() => recaptchaConfiguration({ ...process.env, ...changed }), rejects('unavailable'));
  assert.throws(() => recaptchaConfiguration({ ...process.env, NODE_ENV: 'development', RECAPTCHA_MODE: 'disabled', CONTACT_DELIVERY_MODE: 'ses' }), rejects('unavailable'));
  assert.deepEqual(recaptchaConfiguration({ NODE_ENV: 'development', RECAPTCHA_MODE: 'disabled', CONTACT_DELIVERY_MODE: 'capture' }), { enabled: false });
  assert.throws(() => recaptchaConfiguration({ NODE_ENV: 'development', CONTACT_DELIVERY_MODE: 'capture' }), rejects('unavailable'));
});

test('opaque tokens are bounded and cannot contain whitespace or control characters', async () => {
  assert.equal(validRecaptchaToken(`${token}.opaque/+suffix`), true);
  for (const value of [undefined, '', 'short', `${token} `, `${token}\n`, `${token}\u200b`, 'x'.repeat(16_385)]) assert.equal(validRecaptchaToken(value), false);
  await assert.rejects(verifyRecaptcha('', 'https://example.test', recaptchaConfiguration()), rejects('rejected'));
  assert.equal(calls.length, 0);
});

test('score, exact action, hostname binding, validity and timestamp must all pass', async t => {
  const changes = [
    { riskAnalysis: { score: 0.49 } }, { riskAnalysis: { score: '0.9' } }, { riskAnalysis: { score: -1 } },
    { riskAnalysis: { score: 1.1 } }, { riskAnalysis: { score: null } },
    { tokenProperties: { valid: false } }, { tokenProperties: { valid: 'true' } },
    { tokenProperties: { action: 'homepage' } }, { tokenProperties: { hostname: 'example.test.attacker.test' } },
    { tokenProperties: { hostname: 'www.example.test' } }, { tokenProperties: { invalidReason: 'DUPE' } },
    { tokenProperties: { createTime: new Date(now - 120_001).toISOString() } },
    { tokenProperties: { createTime: new Date(now + 10_001).toISOString() } },
    { tokenProperties: { createTime: undefined } }, { tokenProperties: { createTime: '2031-01-01' } },
  ];
  for (const changed of changes) {
    const value = passed();
    const result = { ...value, ...changed, tokenProperties: { ...value.tokenProperties, ...changed.tokenProperties } };
    t.mock.method(globalThis, 'fetch', async () => Response.json(result));
    const config = recaptchaConfiguration({ ...process.env, RECAPTCHA_ALLOWED_HOSTNAMES: 'example.test,www.example.test' });
    await assert.rejects(verifyRecaptcha(token, 'https://example.test', config), rejects('rejected'));
  }
  t.mock.method(globalThis, 'fetch', async () => Response.json({ ...passed(), tokenProperties: { ...passed().tokenProperties, invalidReason: 'INVALID_REASON_UNSPECIFIED', createTime: '2031-01-01T12:00:00.000000000Z' }, riskAnalysis: { score: 0.5 } }));
  await verifyRecaptcha(token, 'https://example.test', recaptchaConfiguration());
});

test('a forged or unexpected origin cannot choose a verification host', async () => {
  for (const origin of ['https://attacker.test', 'https://example.test/path', 'https://example.test/', 'https://user:pass@example.test']) await assert.rejects(verifyRecaptcha(token, origin, recaptchaConfiguration()), rejects('unavailable'));
  assert.equal(calls.length, 0);
});

test('failed browser signals cannot be rescued by a high score; absent or false optional flags remain compatible', async t => {
  for (const clientSignalsFailed of [true, 'false', null, 0]) {
    t.mock.method(globalThis, 'fetch', async () => Response.json({ ...passed(), tokenProperties: { ...passed().tokenProperties, clientSignalsFailed } }));
    await assert.rejects(verifyRecaptcha(token, 'https://example.test', recaptchaConfiguration()), rejects('unavailable'));
  }
  for (const tokenProperties of [passed().tokenProperties, { ...passed().tokenProperties, clientSignalsFailed: false }]) {
    t.mock.method(globalThis, 'fetch', async () => Response.json({ ...passed(), tokenProperties, futureProviderField: true, riskAnalysis: { score: 0.9, reasons: ['LOW_CONFIDENCE_SCORE'] } }));
    await verifyRecaptcha(token, 'https://example.test', recaptchaConfiguration());
  }
});

test('HTTP errors, quota payloads, legacy fail-open scores and malformed responses fail closed without retry', async t => {
  for (const response of [
    () => Response.json(passed(), { status: 429 }),
    () => Response.json({ ...passed(), error: { message: 'quota exhausted' } }),
    () => Response.json({ success: true, score: 0.9, 'error-codes': ['Over free quota.'] }),
    () => Response.json({ ...passed(), 'error-codes': [] }),
    () => Response.json([]), () => Response.json({}),
    () => new Response('invalid', { headers: { 'content-type': 'application/json' } }),
    () => new Response('{}', { headers: { 'content-type': 'text/html' } }),
    () => new Response('x'.repeat(16_385), { headers: { 'content-type': 'application/json' } }),
    () => new Response('{}', { headers: { 'content-type': 'application/json', 'content-length': '16385' } }),
  ]) {
    const transport = t.mock.method(globalThis, 'fetch', async () => response());
    await assert.rejects(verifyRecaptcha(token, 'https://example.test', recaptchaConfiguration()), rejects('unavailable'));
    assert.equal(transport.mock.calls.length, 1);
  }
  const transport = t.mock.method(globalThis, 'fetch', async () => { throw new Error(`network ${token} secret`); });
  await assert.rejects(verifyRecaptcha(token, 'https://example.test', recaptchaConfiguration()), error => rejects('unavailable')(error) && !error.message.includes(token));
  assert.equal(transport.mock.calls.length, 1);
});

test('untrusted forwarding and oversized user-agent signals are omitted', async () => {
  process.env.CONTACT_TRUST_ALB = 'false';
  await verifyRecaptcha(token, 'https://example.test', recaptchaConfiguration(), clientRequest('203.0.113.10', undefined, { headers: { 'user-agent': 'x'.repeat(513) } }));
  const event = JSON.parse(calls[0].options.body).event;
  assert.equal(event.userIpAddress, undefined);
  assert.equal(event.userAgent, undefined);
});
