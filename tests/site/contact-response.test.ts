import assert from 'node:assert/strict';
import test from 'node:test';
import { parseContactReply } from '../../apps/site/src/contact/form.ts';

test('only a complete server acknowledgement can permit the form to clear submitted text', () => {
  for (const value of [null, [], 'sent', {}, { ok: true }, { ok: true, message: 'sent' },
    { ok: true, deliveryAccepted: true, message: '' }, { ok: true, deliveryAccepted: true, message: ' '.repeat(3) },
    { ok: true, deliveryAccepted: true, message: 'x'.repeat(1001) },
    { ok: 'true', deliveryAccepted: true, message: 'sent' }, { ok: false, deliveryAccepted: true, message: 'failed' }]) {
    assert.throws(() => parseContactReply(value), /acknowledgement/);
  }
  assert.deepEqual(parseContactReply({ ok: true, deliveryAccepted: true, message: 'Accepted for delivery.' }),
    { ok: true, deliveryAccepted: true, message: 'Accepted for delivery.' });
  // Local capture and quiet honeypot replies intentionally accept the form
  // without representing a lead delivered to SES.
  assert.equal(parseContactReply({ ok: true, deliveryAccepted: false, message: 'Captured locally.' }).deliveryAccepted, false);
  assert.equal(parseContactReply({ ok: false, deliveryAccepted: false, message: 'Please try later.' }).ok, false);
});
