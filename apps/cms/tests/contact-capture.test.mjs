import assert from 'node:assert/strict';
import { mkdtemp, readdir, readFile, rm } from 'node:fs/promises';
import path from 'node:path';
import test from 'node:test';
import { SESv2Client } from '@aws-sdk/client-sesv2';
import { reservationStore } from './helpers.mjs';

Object.assign(process.env, {
  NODE_ENV: 'test', CONTACT_DELIVERY_MODE: 'capture', CONTACT_TRUST_ALB: 'false',
  CONTACT_ALLOWED_ORIGINS: 'http://127.0.0.1:4321', SITE_BASE_URL: 'http://127.0.0.1:4321',
  RECAPTCHA_MODE: 'disabled', PAYLOAD_SECRET: 'local-test-only-never-production',
});
const { handleContact } = await import('../src/contact/handler.ts');

test('local branded capture succeeds without advertising a delivered lead', async t => {
  const originalDirectory = process.cwd();
  const directory = await mkdtemp(path.join(originalDirectory, '.contact-capture-test-'));
  t.after(async () => { process.chdir(originalDirectory); await rm(directory, { recursive: true, force: true }); });
  process.chdir(directory);
  const ses = t.mock.method(SESv2Client.prototype, 'send', async () => { throw new Error('Local capture must not send mail.'); });
  const provider = t.mock.method(globalThis, 'fetch', async () => { throw new Error('Disabled local capture must not call Google.'); });
  const payload = { ...reservationStore(), async findGlobal() { return { enabled: true, senderEmail: 'sender@example.test', recipientEmail: 'recipient@example.test' }; } };
  const response = await handleContact(new Request('http://127.0.0.1:3000/api/contact', {
    method: 'POST', headers: { origin: 'http://127.0.0.1:4321', accept: 'application/json', 'content-type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({ name: 'Fixture Visitor', email: 'visitor@example.test', company: '', message: 'Please help improve our company website and its content.', source: '/contact-us', website: '' }),
  }), async () => payload);
  assert.equal(response.status, 200);
  const result = await response.json();
  assert.equal(result.ok, true);
  assert.equal(result.deliveryAccepted, false);
  assert.match(result.message, /No email was sent/);
  assert.equal(ses.mock.calls.length, 0);
  assert.equal(provider.mock.calls.length, 0);
  const outbox = path.join(directory, '.local/contact-outbox');
  const [filename] = await readdir(outbox);
  const capture = JSON.parse(await readFile(path.join(outbox, filename), 'utf8'));
  assert.match(capture.html, /RED CLOVER SOFTWARE/);
  assert.match(capture.body, /Please help improve/);
});
