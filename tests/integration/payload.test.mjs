import assert from 'node:assert/strict';
import test from 'node:test';
import { openTestDatabase } from './database.mjs';

const anonymous = { overrideAccess: false, user: null, draft: false, depth: 0 };
const forbidden = error => error?.status === 403;

test('migrated PostgreSQL preserves the publication and delivery boundaries', { timeout: 240_000 }, async t => {
  const { payload, inspector, close } = await openTestDatabase();
  t.after(close);

  await t.test('committed migrations provide the runtime schema and shared quota unique constraint', async () => {
    const { migrations } = await import('../../apps/cms/src/migrations/index.ts');
    const applied = await inspector.query('SELECT name FROM payload_migrations ORDER BY id');
    assert.deepEqual(applied.rows.map(row => row.name), migrations.map(migration => migration.name));
    const columns = await inspector.query("SELECT table_name, column_name FROM information_schema.columns WHERE table_schema = 'public' AND ((table_name = 'users' AND column_name = 'reset_password_requested_at') OR (table_name = 'media' AND column_name = '_objectkey'))");
    assert.equal(columns.rows.length, 2, 'The security migration must be present, not hidden by development schema push.');
    const record = { key: 'unique-reservation', bucket: 'schema-check', expiresAt: '2035-01-01T00:00:00.000Z' };
    await payload.create({ collection: 'contact-rate-limits', data: record, overrideAccess: true });
    await assert.rejects(payload.create({ collection: 'contact-rate-limits', data: record, overrideAccess: true }));
    const saved = await payload.find({ collection: 'contact-rate-limits', where: { key: { equals: record.key } }, overrideAccess: true });
    assert.equal(saved.totalDocs, 1);
  });

  let publishedPage;
  let publishedStudy;
  await t.test('draft edits never replace published copy in anonymous Local API or public-read responses', async () => {
    publishedPage = await payload.create({ collection: 'pages', overrideAccess: true, data: { title: 'Published page', pathname: '/integration-public', _status: 'published', layoutVersion: 2, sections: [] } });
    await payload.update({ collection: 'pages', id: publishedPage.id, overrideAccess: true, draft: true, data: { title: 'PRIVATE DRAFT COPY', _status: 'draft' } });
    await payload.create({ collection: 'pages', overrideAccess: true, draft: true, data: { title: 'Unpublished page', pathname: '/integration-private', _status: 'draft' } });
    publishedStudy = await payload.create({ collection: 'case-studies', overrideAccess: true, data: { title: 'Public study', slug: 'integration-public', summary: 'Approved summary.', status: 'published', layoutVersion: 2, sections: [], nameWithheld: true, clientName: 'PRIVATE CLIENT NAME', legacyPostId: 'PRIVATE IMPORT ID' } });
    await payload.create({ collection: 'case-studies', overrideAccess: true, data: { title: 'Private study', slug: 'integration-private', summary: 'Not approved.', status: 'draft' } });

    const pages = await payload.find({ ...anonymous, collection: 'pages' });
    assert.deepEqual(pages.docs.map(page => page.pathname), ['/integration-public']);
    assert.equal(pages.docs[0].title, 'Published page');
    const studies = await payload.find({ ...anonymous, collection: 'case-studies' });
    assert.deepEqual(studies.docs.map(study => study.slug), ['integration-public']);
    assert.equal(studies.docs[0].clientName, undefined);
    assert.equal(studies.docs[0].legacyPostId, undefined);

    const { publicRead } = await import('../../apps/cms/src/security/publicReads.ts');
    const response = await publicRead(new Request('http://127.0.0.1:3000/api/pages', { headers: { 'x-forwarded-for': '192.0.2.10', cookie: 'payload-token=untrusted' } }), '/api/pages', async () => payload);
    assert.equal(response.status, 200);
    const body = await response.json();
    assert.deepEqual(body.docs.map(page => page.pathname), ['/integration-public']);
    assert.equal(body.docs[0].title, 'Published page');
    assert.equal(JSON.stringify(body).includes('PRIVATE DRAFT COPY'), false);
  });

  await t.test('anonymous callers cannot read delivery configuration, archive, import state, quotas, or users', async () => {
    await payload.updateGlobal({ slug: 'contact-settings', overrideAccess: true, data: { enabled: true, recipientEmail: 'private-recipient@example.test', senderEmail: 'sender@example.test' } });
    await assert.rejects(payload.findGlobal({ ...anonymous, slug: 'contact-settings' }), forbidden);
    for (const collection of ['users', 'posts', 'contact-rate-limits', 'content-imports']) {
      await assert.rejects(payload.find({ ...anonymous, collection }), forbidden, collection);
    }
    await assert.rejects(payload.create({ ...anonymous, collection: 'pages', data: { title: 'Untrusted write', pathname: '/untrusted' } }), forbidden);
    await assert.rejects(payload.update({ ...anonymous, collection: 'case-studies', id: publishedStudy.id, data: { status: 'draft' } }), forbidden);
    await assert.rejects(payload.delete({ ...anonymous, collection: 'pages', id: publishedPage.id }), forbidden);
  });

  await t.test('partial settings updates cannot enable or retain broken delivery addresses', async () => {
    await assert.rejects(payload.updateGlobal({ slug: 'contact-settings', overrideAccess: true, data: { recipientEmail: '' } }));
    const after = await payload.findGlobal({ slug: 'contact-settings', overrideAccess: true });
    assert.equal(after.enabled, true);
    assert.equal(after.recipientEmail, 'private-recipient@example.test');
    await payload.updateGlobal({ slug: 'contact-settings', overrideAccess: true, data: { enabled: false, recipientEmail: '' } });
    await assert.rejects(payload.updateGlobal({ slug: 'contact-settings', overrideAccess: true, data: { enabled: true } }));
  });

  await t.test('quota reservations enforce three deliveries per client across concurrent database operations', async () => {
    await payload.delete({ collection: 'contact-rate-limits', where: { id: { exists: true } }, overrideAccess: true });
    const { allowContact } = await import('../../apps/cms/src/contact/rateLimit.ts');
    const fixedTime = Date.parse('2030-01-02T12:05:00.000Z');
    const clock = t.mock.method(Date, 'now', () => fixedTime);
    try {
      const request = new Request('http://127.0.0.1:3000/api/contact', { headers: { 'x-forwarded-for': '192.0.2.20' } });
      const results = await Promise.all(Array.from({ length: 12 }, () => allowContact(payload, request)));
      assert.equal(results.filter(Boolean).length, 3, 'Concurrent senders must share the database budget; an in-memory mock cannot prove this.');
      assert.equal(await allowContact(payload, request), false);
      const rows = await payload.find({ collection: 'contact-rate-limits', where: { bucket: { equals: `all:${Math.floor(fixedTime / 3_600_000)}` } }, overrideAccess: true });
      assert.equal(rows.totalDocs, 3);
    } finally { clock.mock.restore(); }
  });

  await t.test('fresh clients cannot exceed the shared hourly or daily delivery budget', async () => {
    await payload.delete({ collection: 'contact-rate-limits', where: { id: { exists: true } }, overrideAccess: true });
    const { allowContact } = await import('../../apps/cms/src/contact/rateLimit.ts');
    const fixedTime = Date.parse('2030-01-02T13:05:00.000Z');
    const clock = t.mock.method(Date, 'now', () => fixedTime);
    const request = index => new Request('http://127.0.0.1:3000/api/contact', { headers: { 'x-forwarded-for': `198.51.100.${index}` } });
    try {
      const results = await Promise.all(Array.from({ length: 40 }, (_, index) => allowContact(payload, request(index + 1))));
      assert.equal(results.filter(Boolean).length, 30);
      assert.equal(await allowContact(payload, request(100)), false);

      // Start a separate hour with yesterday's client state absent and a nearly
      // exhausted daily window. The last slot must have exactly one winner.
      await payload.delete({ collection: 'contact-rate-limits', where: { id: { exists: true } }, overrideAccess: true });
      const bucket = `daily:${Math.floor(fixedTime / 86_400_000)}`;
      for (let slot = 0; slot < 99; slot++) await payload.create({ collection: 'contact-rate-limits', overrideAccess: true, data: { key: `${bucket}:${slot}`, bucket, expiresAt: '2030-01-03T00:00:00.000Z' } });
      const lastSlot = await Promise.all(Array.from({ length: 8 }, (_, index) => allowContact(payload, request(index + 150))));
      assert.equal(lastSlot.filter(Boolean).length, 1);
      const daily = await payload.find({ collection: 'contact-rate-limits', where: { bucket: { equals: bucket } }, overrideAccess: true });
      assert.equal(daily.totalDocs, 100);
    } finally { clock.mock.restore(); }
  });

  await t.test('concurrent use of one CAPTCHA token has exactly one database-backed winner', async () => {
    await payload.delete({ collection: 'contact-rate-limits', where: { id: { exists: true } }, overrideAccess: true });
    const { claimCaptchaToken } = await import('../../apps/cms/src/contact/rateLimit.ts');
    const fixedTime = Date.parse('2030-01-02T14:05:00.000Z');
    const clock = t.mock.method(Date, 'now', () => fixedTime);
    const token = 'synthetic-single-use-captcha-token';
    try {
      const results = await Promise.all(Array.from({ length: 8 }, () => claimCaptchaToken(payload, token)));
      assert.equal(results.filter(Boolean).length, 1, 'Two CMS workers must not assess or deliver the same token concurrently.');
      assert.equal(await claimCaptchaToken(payload, token), false, 'A later request must also observe the shared replay claim.');
      assert.equal(await claimCaptchaToken(payload, 'different-synthetic-captcha-token'), true);
      const claims = await payload.find({ collection: 'contact-rate-limits', where: { bucket: { equals: 'captcha-tokens' } }, overrideAccess: true });
      assert.equal(claims.totalDocs, 2);
      assert.equal(JSON.stringify(claims.docs).includes(token), false, 'Persist only token digests, never the provider credential.');
      assert.ok(claims.docs.every(claim => Date.parse(claim.expiresAt) > fixedTime && Date.parse(claim.expiresAt) <= fixedTime + 300_000), 'Replay claims must expire after the short token validity window.');
    } finally { clock.mock.restore(); }
  });

  await t.test('assessment retries and email deliveries have independent shared client budgets', async () => {
    await payload.delete({ collection: 'contact-rate-limits', where: { id: { exists: true } }, overrideAccess: true });
    const { allowCaptchaVerification, allowContact, CAPTCHA_VERIFICATION_LIMITS } = await import('../../apps/cms/src/contact/rateLimit.ts');
    const fixedTime = Date.parse('2030-01-02T15:05:00.000Z');
    const clock = t.mock.method(Date, 'now', () => fixedTime);
    const request = lastOctet => new Request('http://127.0.0.1:3000/api/contact', { headers: { 'x-forwarded-for': `192.0.2.${lastOctet}` } });
    try {
      const assessmentClient = request(30);
      const attempts = await Promise.all(Array.from({ length: CAPTCHA_VERIFICATION_LIMITS.client + 3 }, () => allowCaptchaVerification(payload, assessmentClient)));
      assert.equal(attempts.filter(Boolean).length, CAPTCHA_VERIFICATION_LIMITS.client, 'The assessment budget must survive concurrent workers.');
      assert.equal(await allowCaptchaVerification(payload, assessmentClient), false);
      const deliveries = await Promise.all(Array.from({ length: 4 }, () => allowContact(payload, assessmentClient)));
      assert.equal(deliveries.filter(Boolean).length, 3, 'Rejected CAPTCHA attempts must not spend the delivery allowance.');

      const deliveryClient = request(31);
      const sends = await Promise.all(Array.from({ length: 4 }, () => allowContact(payload, deliveryClient)));
      assert.equal(sends.filter(Boolean).length, 3);
      const verifications = await Promise.all(Array.from({ length: CAPTCHA_VERIFICATION_LIMITS.client + 1 }, () => allowCaptchaVerification(payload, deliveryClient)));
      assert.equal(verifications.filter(Boolean).length, CAPTCHA_VERIFICATION_LIMITS.client, 'Delivery reservations must not spend the separate assessment allowance.');
      assert.equal(await allowContact(payload, deliveryClient), false);
    } finally { clock.mock.restore(); }
  });

  await t.test('fresh clients race for only the final shared hourly or daily CAPTCHA assessment slot', async () => {
    const { allowCaptchaVerification, allowContact, CAPTCHA_VERIFICATION_LIMITS } = await import('../../apps/cms/src/contact/rateLimit.ts');
    const fixedTime = Date.parse('2030-01-02T16:05:00.000Z');
    const clock = t.mock.method(Date, 'now', () => fixedTime);
    const request = lastOctet => new Request('http://127.0.0.1:3000/api/contact', { headers: { 'x-forwarded-for': `198.51.100.${lastOctet}` } });
    try {
      for (const [scope, seconds, allowance] of [['captcha-hour', 3600, CAPTCHA_VERIFICATION_LIMITS.hourly], ['captcha-day', 86400, CAPTCHA_VERIFICATION_LIMITS.daily]]) {
        await payload.delete({ collection: 'contact-rate-limits', where: { id: { exists: true } }, overrideAccess: true });
        const window = Math.floor(fixedTime / (seconds * 1000));
        const bucket = `${scope}:${window}`;
        const expiresAt = new Date((window + 1) * seconds * 1000).toISOString();
        // Set up a nearly spent window in one disposable-DB round trip; the
        // contended final reservation still uses the production Payload path.
        await inspector.query('INSERT INTO contact_rate_limits (key, bucket, expires_at) SELECT $1 || \':\' || slot, $1, $2::timestamptz FROM generate_series(0, $3::integer) AS slots(slot)', [bucket, expiresAt, allowance - 2]);
        const attempts = await Promise.all(Array.from({ length: 8 }, (_, index) => allowCaptchaVerification(payload, request(index + 1))));
        assert.equal(attempts.filter(Boolean).length, 1, `${scope}: rotating IPs must not overspend the provider budget.`);
        const full = await payload.find({ collection: 'contact-rate-limits', where: { bucket: { equals: bucket } }, overrideAccess: true });
        assert.equal(full.totalDocs, allowance);
        const before = await inspector.query('SELECT count(*)::integer AS count FROM contact_rate_limits');
        assert.equal(await allowCaptchaVerification(payload, request(100)), false);
        const after = await inspector.query('SELECT count(*)::integer AS count FROM contact_rate_limits');
        assert.equal(after.rows[0].count, before.rows[0].count, 'A full global budget must reject new IPs without growing per-client rows.');
        assert.equal(await allowContact(payload, request(101)), true, 'Assessment exhaustion must not corrupt the independent delivery budget.');
      }
    } finally { clock.mock.restore(); }
  });

  await t.test('closing the fixture drains its PostgreSQL pool', async () => {
    const pool = payload.db.pool;
    assert.ok(pool.totalCount > 0, 'The suite must exercise the real pool before shutdown.');
    await close();
    assert.equal(pool.totalCount, 0, 'No Payload connections should outlive the fixture.');
  });
});
