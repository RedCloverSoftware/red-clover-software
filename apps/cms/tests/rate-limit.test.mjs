import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { clientRequest, productionEnvironment, reservationStore } from './helpers.mjs';

productionEnvironment();
const { allowContact, allowCaptchaVerification, claimCaptchaToken, CAPTCHA_VERIFICATION_LIMITS, beginContactRequest, clientKey, trustedClientIp } = await import('../src/contact/rateLimit.ts');
let now = Date.UTC(2030, 0, 1);
beforeEach(t => {
  productionEnvironment();
  now += 86_400_000;
  t.mock.method(Date, 'now', () => now);
});

test('client identity trusts only the ALB-appended peer and never retains the raw address', () => {
  const direct = clientKey(clientRequest('203.0.113.10'));
  assert.match(direct, /^[a-f0-9]{64}$/);
  assert.equal(clientKey(clientRequest('198.51.100.99, 203.0.113.10:443')), direct);
  assert.equal(trustedClientIp(clientRequest('198.51.100.99, 203.0.113.10:443')), '203.0.113.10');
  assert.equal(clientKey(clientRequest('::ffff:203.0.113.10')), direct);
  assert.equal(clientKey(clientRequest('[::ffff:cb00:710a]:443')), direct);
  assert.equal(clientKey(clientRequest('2001:db8:1234:5678::1')), clientKey(clientRequest('2001:db8:1234:5678:ffff::2')));
  assert.notEqual(clientKey(clientRequest('2001:db8:1234:5678::1')), clientKey(clientRequest('2001:db8:1234:5679::1')));
  for (const value of ['', 'unknown', '203.0.113.1, invalid']) assert.equal(clientKey(clientRequest(value)), undefined);
  process.env.CONTACT_TRUST_ALB = 'false';
  assert.equal(clientKey(clientRequest()), undefined);
  assert.equal(trustedClientIp(clientRequest()), undefined);
});

test('admission has four concurrent slots and releases each slot exactly once', () => {
  const releases = Array.from({ length: 4 }, (_, i) => beginContactRequest(clientRequest(`203.0.113.${i + 1}`)));
  assert.ok(releases.every(Boolean));
  assert.equal(beginContactRequest(clientRequest('203.0.113.5')), undefined);
  releases[0]();
  releases[0]();
  const fourth = beginContactRequest(clientRequest('203.0.113.6'));
  assert.equal(typeof fourth, 'function');
  assert.equal(beginContactRequest(clientRequest('203.0.113.7')), undefined);
  fourth();
  releases.slice(1).forEach(release => release());
});

test('admission replenishes by window while preserving the active request cap', () => {
  for (let i = 0; i < 12; i++) { const release = beginContactRequest(clientRequest()); assert.ok(release); release(); }
  assert.equal(beginContactRequest(clientRequest()), undefined);
  now += 60_000;
  const release = beginContactRequest(clientRequest());
  assert.ok(release);
  release();
});

test('reservation collisions retry spare slots, never grant more than the client budget', async () => {
  const store = reservationStore();
  const decisions = await Promise.all(Array.from({ length: 12 }, () => allowContact(store, clientRequest())));
  assert.equal(decisions.filter(Boolean).length, 3);
  assert.equal([...store.rows.values()].filter(row => row.bucket.startsWith('all:')).length, 3);
  assert.ok([...store.rows.values()].every(row => !row.key.includes('203.0.113.10')));
});

test('full global budget rejects new clients before creating additional reservations', async () => {
  const store = reservationStore();
  for (let i = 0; i < 30; i++) assert.equal(await allowContact(store, clientRequest(`203.0.113.${i + 1}`)), true);
  const size = store.rows.size;
  assert.equal(await allowContact(store, clientRequest('198.51.100.1')), false);
  assert.equal(store.rows.size, size);
});

test('database write failures do not masquerade as reservation conflicts', async () => {
  const outage = new Error('database unavailable');
  const store = reservationStore();
  store.create = async () => { throw outage; };
  await assert.rejects(allowContact(store, clientRequest()), error => error === outage);
});

test('verification quota races are bounded separately from actual delivery reservations', async () => {
  const store = reservationStore();
  const results = await Promise.all(Array.from({ length: 20 }, () => allowCaptchaVerification(store, clientRequest())));
  assert.equal(results.filter(Boolean).length, CAPTCHA_VERIFICATION_LIMITS.client);
  assert.equal([...store.rows.values()].filter(row => row.bucket.startsWith('captcha-hour:')).length, CAPTCHA_VERIFICATION_LIMITS.client);
  assert.ok([...store.rows.values()].every(row => row.bucket.startsWith('captcha-')));
  assert.equal(await allowContact(store, clientRequest()), true, 'rejected CAPTCHA assessments cannot exhaust the send budget');
});

test('verification global budgets bound provider costs even when clients change addresses', async () => {
  const store = reservationStore();
  for (let index = 0; index < CAPTCHA_VERIFICATION_LIMITS.hourly; index++) assert.equal(await allowCaptchaVerification(store, clientRequest(`203.0.113.${index + 1}`)), true);
  const size = store.rows.size;
  assert.equal(await allowCaptchaVerification(store, clientRequest('198.51.100.1')), false);
  assert.equal(store.rows.size, size);
  // A new hour retains the daily budget. Pre-fill the remaining shared slots.
  now += 3_600_000;
  const day = Math.floor(now / 86_400_000);
  for (let slot = CAPTCHA_VERIFICATION_LIMITS.hourly; slot < CAPTCHA_VERIFICATION_LIMITS.daily; slot++) await store.create({ collection: 'contact-rate-limits', data: { key: `captcha-day:${day}:${slot}`, bucket: `captcha-day:${day}`, expiresAt: new Date((day + 1) * 86_400_000).toISOString() } });
  assert.equal(await allowCaptchaVerification(store, clientRequest('198.51.100.2')), false);
});

test('a token digest has one winner across concurrent handlers and database errors never count as a replay', async () => {
  const store = reservationStore();
  const token = 'a-single-use-test-token-never-stored-raw';
  const results = await Promise.all(Array.from({ length: 8 }, () => claimCaptchaToken(store, token)));
  assert.equal(results.filter(Boolean).length, 1);
  const [row] = store.rows.values();
  assert.match(row.key, /^captcha-token:[a-f0-9]{64}$/);
  assert.equal(row.expiresAt, new Date(now + 130_000).toISOString());
  assert.equal(JSON.stringify(row).includes(token), false);
  const outage = new Error('storage unavailable');
  const broken = reservationStore();
  broken.create = async () => { throw outage; };
  await assert.rejects(claimCaptchaToken(broken, 'new-unclaimed-test-token'), error => error === outage);
});
