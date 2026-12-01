// Injected into a short-lived ECS task by database-probe.py. No Payload import,
// application hooks, mail, writes, runtime AWS role or interactive shell.
const { createRequire } = require('node:module');
const { readFileSync } = require('node:fs');
const emit = value => console.log('RC_DB_METADATA_V1 ' + JSON.stringify(value));
let client;
let phase = 'setup';
const watchdog = setTimeout(() => { emit({ error: 'DEADLINE', phase }); process.exit(124); }, 60000);
(async () => {
  const load = createRequire('/app/apps/cms/package.json');
  const { Client } = createRequire(load.resolve('@payloadcms/db-postgres'))('pg');
  const env = process.env;
  if (!env.DB_HOST || !env.DB_USER || !env.DB_PASS || !env.DB_NAME) throw new Error('Missing DB configuration');
  client = new Client({
    host: env.DB_HOST, port: 5432, database: env.DB_NAME, user: env.DB_USER, password: env.DB_PASS,
    ssl: { ca: readFileSync(env.DB_CA_FILE || '/usr/local/share/ca-certificates/rds-ca-global.crt', 'utf8'), rejectUnauthorized: true },
    application_name: 'red-clover-readonly-security-probe', connectionTimeoutMillis: 5000, query_timeout: 15000,
    options: '-c default_transaction_read_only=on -c statement_timeout=10000 -c lock_timeout=1000 -c idle_in_transaction_session_timeout=15000',
  });
  phase = 'connect';
  await client.connect();
  // The Python launcher substitutes the reviewed SQL file here. Splitting is
  // deliberately restricted to this simple, fixed SQL file, not arbitrary SQL.
  const statements = __METADATA_SQL__;
  for (let index = 0; index < statements.length; index++) {
    phase = 'statement-' + index;
    const result = await client.query(statements[index]);
    if (result.command !== 'SELECT') continue;
    for (let offset = 0; offset < result.rows.length || offset === 0; offset += 25) emit({ query: index, offset, rows: result.rows.slice(offset, offset + 25) });
  }
  // Deployment history only, never user/content rows. The catalog guard permits
  // useful results even if an earlier database has no migration table yet.
  phase = 'migration-history';
  const exists = await client.query("SELECT to_regclass('public.payload_migrations') IS NOT NULL AS present");
  if (exists.rows[0].present) {
    const result = await client.query('SELECT name, batch FROM public.payload_migrations ORDER BY id');
    emit({ migrationHistory: result.rows });
  }
  emit({ complete: true });
})().catch(error => {
  // Database/network errors can contain connection details. Return codes only.
  const code = typeof error.code === 'string' && /^[A-Z0-9_]{1,50}$/.test(error.code) ? error.code : 'PROBE_FAILED';
  emit({ error: code, phase }); process.exitCode = 1;
}).finally(async () => {
  try { if (client) await client.end(); } catch { process.exitCode = 1; }
  clearTimeout(watchdog);
});
