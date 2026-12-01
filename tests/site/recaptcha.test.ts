import assert from 'node:assert/strict';
import test from 'node:test';
import { CONTACT_ACTION, requestContactToken, validContactToken, validSiteKey } from '../../apps/site/src/contact/recaptcha.ts';

const siteKey = 'fixture_public_site_key_123456789';
test('each submit obtains a fresh fixed-action token and never caches a successful token', async () => {
  let calls = 0;
  const provider = { ready(callback: () => void) { callback(); }, async execute(key: string, options: { action: string }) {
    assert.equal(key, siteKey);
    assert.deepEqual(options, { action: CONTACT_ACTION });
    return `fixture_fresh_token_${++calls}_123456789`;
  } };
  const first = await requestContactToken(siteKey, async () => provider);
  const second = await requestContactToken(siteKey, async () => provider);
  assert.notEqual(first, second);
  assert.equal(calls, 2);
});

test('provider errors, empty/oversized tokens and missing configuration never create a usable submission', async () => {
  assert.equal(validSiteKey(''), false);
  assert.equal(validSiteKey('key<script>'), false);
  assert.equal(validSiteKey(siteKey), true);
  let invoked = false;
  await assert.rejects(requestContactToken('', async () => { invoked = true; throw new Error('unexpected'); }), /not configured/);
  assert.equal(invoked, false);
  await assert.rejects(requestContactToken(siteKey, async () => { throw new Error('blocked'); }), /blocked/);
  for (const value of ['', 'short', 'x'.repeat(16_385), 'a'.repeat(25) + '\n', 'a'.repeat(25) + '\u200b']) {
    assert.equal(validContactToken(value), false);
    await assert.rejects(requestContactToken(siteKey, async () => ({ ready() {}, execute: async () => value })), /no usable token/);
  }
  // Tokens are opaque; don't guess a provider-specific alphabet.
  assert.equal(validContactToken('opaque.token/with+symbols-1234'), true);
});

test('a stalled verifier is bounded and a retry obtains a new result', async () => {
  await assert.rejects(requestContactToken(siteKey, () => new Promise(() => {}), 1), /timed out/);
  assert.equal(await requestContactToken(siteKey, async () => ({ ready() {}, execute: async () => 'new_fixture_token_123456789' })), 'new_fixture_token_123456789');
});
