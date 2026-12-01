import assert from 'node:assert/strict';

/** In-memory Local API double; only the Postgres suite proves real uniqueness. */
export function reservationStore() {
  const rows = new Map();
  let serial = 0;
  return {
    rows,
    async find({ collection, where, limit }) {
      assert.equal(collection, 'contact-rate-limits');
      const docs = [...rows.values()].filter(row =>
        where.bucket ? row.bucket === where.bucket.equals :
          where.key ? row.key === where.key.equals : row.expiresAt < where.expiresAt.less_than);
      return { docs: docs.slice(0, limit) };
    },
    async create({ collection, data }) {
      assert.equal(collection, 'contact-rate-limits');
      if (rows.has(data.key)) throw new Error('unique reservation collision');
      const row = { ...data, id: ++serial };
      rows.set(data.key, row);
      return row;
    },
    async delete({ where }) {
      for (const [key, row] of rows) if (where.id.in.includes(row.id)) rows.delete(key);
    },
  };
}

export function clientRequest(address = '203.0.113.10', url = 'https://cms.example.test/api/contact', init = {}) {
  return new Request(url, { ...init, headers: { 'x-forwarded-for': address, ...init.headers } });
}

export function productionEnvironment() {
  Object.assign(process.env, {
    NODE_ENV: 'production', CONTACT_TRUST_ALB: 'true',
    PAYLOAD_SECRET: 'test-only-contact-key-do-not-use-in-production',
    CMS_PUBLIC_URL: 'https://cms.example.test', SITE_BASE_URL: 'https://example.test',
    CONTACT_ALLOWED_ORIGINS: 'https://example.test', CONTACT_DELIVERY_MODE: 'ses',
    CONTACT_SENDER_DOMAIN: 'example.test', SES_REGION: 'us-east-1',
    RECAPTCHA_MODE: 'required', RECAPTCHA_PROJECT_ID: 'red-clover-test',
    RECAPTCHA_API_KEY: 'test-only-api-key-not-a-real-credential', RECAPTCHA_SITE_KEY: 'test-only-site-key-not-a-real-credential',
    RECAPTCHA_ALLOWED_HOSTNAMES: 'example.test', RECAPTCHA_MIN_SCORE: '0.5',
  });
}
