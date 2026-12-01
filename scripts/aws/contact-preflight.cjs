// Read legacy contact configuration before the old CMS stops. No application
// initialization, writes or mailbox values in logs. Uses the active task's TLS.
const { createRequire } = require('node:module');
const { readFileSync } = require('node:fs');
const load = createRequire('/app/apps/cms/package.json');
const { Client } = createRequire(load.resolve('@payloadcms/db-postgres'))('pg');
const env = process.env;
const client = new Client({
  host: env.DB_HOST, database: env.DB_NAME, user: env.DB_USER, password: env.DB_PASS,
  ssl: { ca: readFileSync(env.DB_CA_FILE || '/usr/local/share/ca-certificates/rds-ca-global.crt'), rejectUnauthorized: true },
  application_name: 'red-clover-bootstrap-readiness', connectionTimeoutMillis: 5000, query_timeout: 10000,
  options: '-c default_transaction_read_only=on -c statement_timeout=8000',
});
// The preflight executes on an older installed image. Keep this mailbox
// contract aligned with apps/cms/src/contact/validation.ts.
function mailbox(value) {
  if (typeof value !== 'string' || value.length > 254 || /[\s\x00-\x1f\x7f]/.test(value)) return false;
  const parts = value.split('@');
  if (parts.length !== 2) return false;
  const [local, domain] = parts;
  if (!local || local.length > 64 || local.startsWith('.') || local.endsWith('.') || local.includes('..')) return false;
  const labels = domain.split('.');
  return /^[A-Za-z0-9.!#$%&'*+\/=?^_`{|}~-]+$/.test(local) && labels.length > 1
    && labels.every(label => /^[A-Za-z0-9](?:[A-Za-z0-9-]{0,61}[A-Za-z0-9])?$/.test(label));
}

async function check() {
  await client.connect();
  const { rows } = await client.query('SELECT enabled, sender_email, recipient_email FROM public.contact_settings LIMIT 2');
  if (rows.length !== 1) throw new Error('settings');
  const settings = rows[0];
  if (process.argv[1] === 'staged') {
    const result = await client.query('SELECT EXISTS(SELECT FROM public.users) AND EXISTS(SELECT FROM public.pages) AS populated');
    if (settings.enabled !== false || !result.rows[0].populated) throw new Error('staged');
    return;
  }
  if (!settings.enabled || !mailbox(settings.sender_email) || !mailbox(settings.recipient_email)
      || settings.sender_email.split('@')[1].toLowerCase() !== 'redcloversoftware.ca') throw new Error('settings');
  if (env.RC_SES_SANDBOX === 'true') {
    const { SESv2Client, GetEmailIdentityCommand } = load('@aws-sdk/client-sesv2');
    const ses = new SESv2Client({ region: 'us-east-1', maxAttempts: 2 });
    const parts = settings.recipient_email.split('@')[1].toLowerCase().split('.');
    try {
      for (const name of [settings.recipient_email, ...parts.slice(0, -1).map((_, i) => parts.slice(i).join('.'))]) {
        try {
          const id = await ses.send(new GetEmailIdentityCommand({ EmailIdentity: name }));
          if (id.VerifiedForSendingStatus) return;
        } catch (error) { if (error.name !== 'NotFoundException') throw error; }
      }
      throw new Error('sandbox');
    } finally { ses.destroy(); }
  }
}
check().then(() => console.log('Private CMS configuration preflight passed.')).catch(() => {
  console.error('Private CMS configuration preflight failed. Check imported content, Contact Settings and SES sandbox eligibility.');
  process.exitCode = 1;
}).finally(() => client.end());

