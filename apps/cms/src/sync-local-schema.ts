/** Explicit local-only schema initialization; never seeds or imports content. */
import { getPayload } from 'payload';

if (process.env.NODE_ENV === 'production' || process.env.DB_HOST || process.env.S3_BUCKET) throw new Error('schema:sync is only for the local development CMS with on-disk media. Use reviewed migrations in AWS.');
const connection = new URL(process.env.DATABASE_URL || 'postgres://payload:payload@127.0.0.1:5432/payload');
if (!['postgres:', 'postgresql:'].includes(connection.protocol) || !['localhost', '127.0.0.1', '[::1]'].includes(connection.hostname)) throw new Error('schema:sync refuses a non-loopback database connection.');
if (process.env.CMS_DB_PUSH !== 'true') throw new Error('Run explicitly with CMS_DB_PUSH=true pnpm --filter @red-clover/cms schema:sync after backing up the local database and stopping other CMS processes.');
// Import after the guards. Unlike Next.js Ready, getPayload completes database
// initialization and development schema synchronization before returning.
const { default: config } = await import('./payload.config');
console.info(`Synchronizing local CMS schema at ${connection.hostname}:${connection.port || '5432'}${connection.pathname}. No seed or content import will run.`);
const payload = await getPayload({ config });
for (const collection of ['media', 'pages', 'case-studies', 'posts', 'contact-rate-limits', 'content-imports'] as const) {
  await payload.find({ collection, limit: 1, depth: 0, overrideAccess: true });
}
await payload.find({ collection: 'pages', draft: true, limit: 1, depth: 0, overrideAccess: true });
for (const slug of ['header', 'footer', 'site-settings', 'contact-settings'] as const) {
  await payload.findGlobal({ slug, depth: 0, overrideAccess: true });
}
payload.logger.info('Local CMS schema synchronized; collection, saved-draft and global reads succeeded. You can now run content:export with CMS_DB_PUSH=false.');
process.exit(0);
