import assert from 'node:assert/strict';
import { randomBytes } from 'node:crypto';
import { mkdtemp, rm } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { tmpdir } from 'node:os';
import path from 'node:path';
import { spawnSync } from 'node:child_process';
import { fileURLToPath, pathToFileURL } from 'node:url';

const root = fileURLToPath(new URL('../../', import.meta.url));
const cmsRequire = createRequire(path.join(root, 'apps/cms/package.json'));

/** Refuse production, the normal local CMS database, URL overrides, and accidental reuse. */
export function testDatabaseURL(env = process.env) {
  assert.equal(env.TEST_DATABASE_RESET, 'red_clover_test', 'Set TEST_DATABASE_RESET=red_clover_test to acknowledge writes to the disposable test database.');
  assert.ok(env.TEST_DATABASE_URL, 'TEST_DATABASE_URL is required; DATABASE_URL is never used as a fallback.');
  const url = new URL(env.TEST_DATABASE_URL);
  assert.ok(['postgres:', 'postgresql:'].includes(url.protocol), 'Use a PostgreSQL test URL.');
  assert.ok(['127.0.0.1', 'localhost', '[::1]'].includes(url.hostname), 'The test database must be on loopback, never an RDS endpoint.');
  assert.equal(url.pathname, '/red_clover_test', 'Only the dedicated red_clover_test database is allowed.');
  assert.equal(url.username, 'payload', 'Use the disposable payload database user.');
  assert.equal(url.search, '', 'Test database URL query overrides are forbidden.');
  assert.equal(url.hash, '', 'Test database URL fragments are forbidden.');
  return url.toString();
}

/** Migrate an empty throwaway database with the real application config, never schema push. */
export async function openTestDatabase() {
  const databaseURL = testDatabaseURL();
  const fixtureDirectory = await mkdtemp(path.join(tmpdir(), 'red-clover-test-'));
  let payload;
  let pool;
  let inspector;
  let closing;
  const dispose = async () => {
    try {
      try { await payload?.destroy(); }
      finally { await pool?.end(); }
    } finally {
      try { await inspector?.end(); }
      finally { await rm(fixtureDirectory, { recursive: true, force: true }); }
    }
  };
  const close = () => (closing ??= dispose());

  // Override every app-controlled external service setting before importing
  // application modules or the Payload CLI's dotenv loader. Tests never send mail.
  Object.assign(process.env, {
    NODE_ENV: 'test', DATABASE_URL: databaseURL, CMS_DB_PUSH: 'false',
    DB_HOST: '', DB_USER: '', DB_PASS: '', DB_NAME: '', DB_CA_FILE: '',
    CMS_DB_STATEMENT_TIMEOUT_MS: '20000',
    PAYLOAD_SECRET: randomBytes(32).toString('hex'),
    CMS_PUBLIC_URL: 'http://127.0.0.1:3000', SITE_BASE_URL: 'http://127.0.0.1:4321',
    CORS_ORIGINS: 'http://127.0.0.1:4321', CMS_MEDIA_DIR: path.join(fixtureDirectory, 'media'),
    // The migration CLI can generate types as a side effect of initialization.
    PAYLOAD_TS_OUTPUT_PATH: path.join(fixtureDirectory, 'payload-types.ts'),
    S3_BUCKET: '', S3_REGION: '', SES_REGION: '', AWS_REGION: '',
    AWS_ACCESS_KEY_ID: '', AWS_SECRET_ACCESS_KEY: '', AWS_SESSION_TOKEN: '',
    AWS_EC2_METADATA_DISABLED: 'true',
    CONTACT_DELIVERY_MODE: 'disabled', CMS_ADMIN_EMAIL_MODE: 'disabled',
    CONTACT_TRUST_ALB: 'true', CMS_ADMIN_GATE_ENABLED: 'false',
    NEXT_TELEMETRY_DISABLED: '1', PAYLOAD_TELEMETRY_DISABLED: 'true',
  });

  try {
    // Resolve the adapter's own pg dependency without depending on hoisting.
    const adapterRequire = createRequire(cmsRequire.resolve('@payloadcms/db-postgres'));
    const { Client } = adapterRequire('pg');
    inspector = new Client({ connectionString: databaseURL, connectionTimeoutMillis: 5000 });
    await inspector.connect();
    const existing = await inspector.query("SELECT tablename FROM pg_tables WHERE schemaname = 'public'");
    assert.equal(existing.rows.length, 0, 'Test database is not empty. Recreate only your disposable test container; this suite never resets or drops an existing schema.');

    const migrated = spawnSync('pnpm', ['--filter', '@red-clover/cms', 'payload', 'migrate'], {
      cwd: root, env: process.env, encoding: 'utf8', timeout: 120_000, maxBuffer: 4 * 1024 * 1024,
    });
    assert.ifError(migrated.error);
    assert.equal(migrated.status, 0, `Committed migrations failed:\n${migrated.stdout}\n${migrated.stderr}`);

    const { BasePayload } = await import(pathToFileURL(cmsRequire.resolve('payload')).href);
    const { default: configPromise } = await import('../../apps/cms/src/payload.config.ts');
    const config = await configPromise;
    const db = {
      ...config.db,
      init(args) {
        const adapter = config.db.init(args);
        // In 3.93.0 an adapter-created pool keeps a reconnect client checked
        // out, and destroy() clears Drizzle's schema without ending the pool.
        // Supply the real pool before connect() so the fixture owns its lifetime.
        pool = new adapter.pg.Pool(adapter.poolOptions);
        adapter.pool = pool;
        return adapter;
      },
    };
    payload = new BasePayload();
    await payload.init({ config: { ...config, db, typescript: { ...config.typescript, autoGenerate: false } } });
    return { payload, inspector, close };
  } catch (error) {
    await close();
    throw error;
  }
}
