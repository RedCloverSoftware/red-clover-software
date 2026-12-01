import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { SESv2Client } from '@aws-sdk/client-sesv2';
import { productionEnvironment } from './helpers.mjs';

productionEnvironment();
const { adminEmail } = await import('../src/email/adminEmail.ts');
let sent;
let destroyed;
beforeEach(t => {
  productionEnvironment();
  process.env.CMS_ADMIN_EMAIL_MODE = 'ses';
  process.env.CMS_ADMIN_EMAIL_FROM = 'cms@example.test';
  process.env.CONTACT_DELIVERY_MODE = 'disabled';
  sent = [];
  destroyed = 0;
  t.mock.method(SESv2Client.prototype, 'send', async function (command) {
    sent.push({ input: command.input, maxAttempts: await this.config.maxAttempts() });
    return { MessageId: 'test-recovery-receipt' };
  });
  t.mock.method(SESv2Client.prototype, 'destroy', () => { destroyed++; });
});
const message = { to: 'admin@example.test', subject: 'Reset your password', text: 'Reset token: test-only-reset-token' };

test('administrator recovery delivery remains independent of disabled public contact delivery', async () => {
  const result = await adminEmail().sendEmail(message);
  assert.deepEqual(result, { messageId: 'test-recovery-receipt' });
  assert.equal(sent.length, 1);
  assert.equal(sent[0].maxAttempts, 1);
  assert.equal(sent[0].input.FromEmailAddress, 'cms@example.test');
  assert.deepEqual(sent[0].input.Destination, { ToAddresses: ['admin@example.test'] });
  assert.equal(destroyed, 1);
});

test('recovery mail cannot gain extra recipients, attachments or injected headers', async () => {
  for (const changes of [
    { to: ['admin@example.test', 'attacker@example.test'] },
    { cc: 'attacker@example.test' }, { bcc: 'attacker@example.test' },
    { attachments: [{ content: 'data' }] }, { subject: 'Reset\r\nBcc: attacker@example.test' },
  ]) await assert.rejects(adminEmail().sendEmail({ ...message, ...changes }), error => error.status === 503);
  assert.equal(sent.length, 0);
});

test('production capture and a sender outside the configured SES domain fail without writing or sending', async () => {
  process.env.CMS_ADMIN_EMAIL_MODE = 'capture';
  await assert.rejects(adminEmail().sendEmail(message), error => error.status === 503);
  process.env.CMS_ADMIN_EMAIL_MODE = 'ses';
  process.env.CMS_ADMIN_EMAIL_FROM = 'cms@other.test';
  await assert.rejects(adminEmail().sendEmail(message), error => error.status === 503);
  assert.equal(sent.length, 0);
});

test('uncertain recovery delivery does not retry or expose reset tokens in its error', async t => {
  const transport = t.mock.method(SESv2Client.prototype, 'send', async () => { throw new Error('admin@example.test test-only-reset-token'); });
  await assert.rejects(adminEmail().sendEmail(message), error => {
    assert.equal(error.status, 503);
    assert.doesNotMatch(error.message, /admin@example|test-only-reset-token/);
    return true;
  });
  assert.equal(transport.mock.calls.length, 1);
  assert.equal(destroyed, 1);
});
