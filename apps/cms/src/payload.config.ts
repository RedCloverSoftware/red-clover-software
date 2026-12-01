import path from 'node:path';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { buildConfig } from 'payload';
import { postgresAdapter } from '@payloadcms/db-postgres';
import { s3Storage } from '@payloadcms/storage-s3';
import sharp from 'sharp';
import { Users } from './collections/Users';
import { Media } from './collections/Media';
import { Pages } from './collections/Pages';
import { LegacyPosts } from './collections/LegacyPosts';
import { CaseStudies } from './collections/CaseStudies';
import { SiteSettings } from './globals/SiteSettings';
import { Header } from './globals/Header';
import { Footer } from './globals/Footer';
import { ContactSettings } from './globals/ContactSettings';
import { ContactRateLimits } from './collections/ContactRateLimits';
import { ContentImports } from './collections/ContentImports';
import { adminEmail } from './email/adminEmail';

const dirname = path.dirname(fileURLToPath(import.meta.url));
const production = process.env.NODE_ENV === 'production';
const secret = process.env.PAYLOAD_SECRET || (production ? '' : 'development-only-change-this-secret');
if (production && (secret.length < 32 || /^(development-only|replace-with|build-only)/i.test(secret))) throw new Error('Production requires a random PAYLOAD_SECRET of at least 32 characters.');

function configuredOrigin(value: string | undefined, name: string, localDefault: string): string {
  const input = value || (production ? '' : localDefault);
  try {
    const url = new URL(input);
    if (!['http:', 'https:'].includes(url.protocol) || (production && url.protocol !== 'https:') || url.username || url.password || url.search || url.hash || url.pathname !== '/') throw new Error();
    return url.origin;
  } catch { throw new Error(`${name} must be an explicit ${production ? 'HTTPS ' : ''}origin without credentials, a path, query or fragment.`); }
}
const cmsOrigin = configuredOrigin(process.env.CMS_PUBLIC_URL, 'CMS_PUBLIC_URL', 'http://127.0.0.1:3000');
const siteOrigin = configuredOrigin(process.env.SITE_BASE_URL, 'SITE_BASE_URL', 'http://127.0.0.1:4321');
const configuredOrigins = (process.env.CORS_ORIGINS || `${cmsOrigin},${siteOrigin}`)
  .split(',').map((item) => item.trim()).filter(Boolean)
  .map(value => configuredOrigin(value, 'CORS_ORIGINS entry', ''));
// Browsers treat localhost and 127.0.0.1 as different origins. Permit both
// loopback names when developing, including an existing .env copied from the
// earlier release. Never add local origins to the production CSRF allowlist.
const localOrigins = ['http://127.0.0.1:3000', 'http://localhost:3000', 'http://127.0.0.1:4321', 'http://localhost:4321'];
const cors = [...new Set([cmsOrigin, ...configuredOrigins, ...(production ? [] : localOrigins)])];
if (production && !process.env.DATABASE_URL && !(process.env.DB_USER && process.env.DB_PASS && process.env.DB_HOST)) throw new Error('Production database credentials are required.');
const dbUrl = process.env.DATABASE_URL || (
  process.env.DB_USER && process.env.DB_PASS && process.env.DB_HOST
    ? `postgres://${encodeURIComponent(process.env.DB_USER)}:${encodeURIComponent(process.env.DB_PASS)}@${process.env.DB_HOST}:5432/${encodeURIComponent(process.env.DB_NAME || 'payload')}`
    : 'postgres://payload:payload@127.0.0.1:5432/payload'
);
// pg connection-string SSL parameters can replace the explicit TLS object.
// Keep certificate validation owned by this config, not a URL query override.
if (production && ['sslmode', 'sslcert', 'sslkey', 'sslrootcert', 'ssl'].some(key => new URL(dbUrl).searchParams.has(key))) throw new Error('Use DB_CA_FILE for database TLS; remove SSL query overrides from DATABASE_URL.');
const statementTimeoutValue = process.env.CMS_DB_STATEMENT_TIMEOUT_MS ?? (production ? '20000' : '0');
if (!/^(0|[1-9]\d*)$/.test(statementTimeoutValue) || !Number.isSafeInteger(Number(statementTimeoutValue)) || Number(statementTimeoutValue) > 3_600_000) throw new Error('CMS_DB_STATEMENT_TIMEOUT_MS must be an integer from 0 to 3600000.');
const statementTimeout = Number(statementTimeoutValue);

export default buildConfig({
  secret,
  email: adminEmail,
  serverURL: cmsOrigin,
  admin: { user: Users.slug, meta: { titleSuffix: ' · Red Clover CMS', defaultOGImageType: 'off' }, importMap: { baseDir: dirname },
    components: {
      logout: { Button: '/components/LogoutButton#LogoutButton' },
      providers: [{ path: '/components/PreviewMediaProvider#PreviewMediaProvider', clientProps: { siteOrigin } }],
    },
  },
  cors,
  // Public-site CORS is for published read-only content. Only CMS-origin
  // requests may use the administrator's cookie for protected operations.
  csrf: production ? [cmsOrigin] : ['http://127.0.0.1:3000', 'http://localhost:3000', cmsOrigin],
  graphQL: { disable: true },
  telemetry: false,
  maxDepth: 3,
  upload: {
    abortOnLimit: true,
    limits: { fileSize: 10 * 1024 * 1024, files: 1, fields: 20, fieldSize: 1024 * 1024, parts: 21 },
    uploadTimeout: 15_000,
  },
  // Keep the old schema solely so an existing database can be imported safely.
  // LegacyPosts has no editor or public API access; Case Studies is the only publication collection.
  collections: [Users, Media, Pages, CaseStudies, LegacyPosts, ContactRateLimits, ContentImports],
  globals: [Header, Footer, SiteSettings, ContactSettings],
  db: postgresAdapter({
    pool: {
      connectionString: dbUrl,
      max: 5,
      connectionTimeoutMillis: 5_000,
      idleTimeoutMillis: 30_000,
      // Cancel costly public queries on the database itself. The deployment
      // wrapper explicitly sets 0 for controlled one-off maintenance tasks.
      statement_timeout: statementTimeout,
      query_timeout: statementTimeout ? statementTimeout + 5_000 : 0,
      ssl: production || process.env.DB_HOST || process.env.DB_CA_FILE
        ? { ca: readFileSync(process.env.DB_CA_FILE || '/usr/local/share/ca-certificates/rds-ca-global.crt', 'utf8'), rejectUnauthorized: true }
        : false,
    },
    push: process.env.NODE_ENV !== 'production' && process.env.CMS_DB_PUSH !== 'false',
    migrationDir: path.resolve(dirname, 'migrations'),
  }),
  // Keep the same storage fields in local migration snapshots and production.
  // Local uploads still stay on disk while the adapter is disabled.
  plugins: [s3Storage({
    enabled: Boolean(process.env.S3_BUCKET && process.env.S3_REGION),
    alwaysInsertFields: true,
    collections: { media: true },
    bucket: process.env.S3_BUCKET || 'local-storage-disabled',
    config: { region: process.env.S3_REGION || 'us-east-1' },
  })],
  sharp,
  typescript: { outputFile: path.resolve(dirname, 'payload-types.ts') },
});
