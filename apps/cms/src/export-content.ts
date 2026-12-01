/** Local editorial export, not a database restore or user/password export. */
import { getPayload } from 'payload';
import { access, mkdir, readFile, realpath, stat, writeFile } from 'node:fs/promises';
import { constants } from 'node:fs';
import { createHash } from 'node:crypto';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import config from './payload.config';
import { localMediaDirectory } from './collections/Media';

if (process.env.NODE_ENV === 'production' || process.env.S3_BUCKET) throw new Error('Export requires the local CMS with on-disk media.');
const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const destination = path.resolve(process.env.CMS_EXPORT_DIR || path.join(root, '.local/content-export'));
const payload = await getPayload({ config });
async function all(collection: 'pages' | 'case-studies' | 'media' | 'posts', draft = false) {
  const documents: Record<string, any>[] = [];
  for (let page = 1; ; page++) {
    const result = await payload.find({ collection, draft, depth: 0, page, limit: 100, sort: 'id', overrideAccess: true, showHiddenFields: true });
    documents.push(...result.docs);
    if (!result.hasNextPage) return documents;
  }
}
async function readExport() {
  try {
    return await Promise.all([
      all('pages'), all('pages', true), all('case-studies'), all('media'), all('posts'),
      payload.findGlobal({ slug: 'header', depth: 0, overrideAccess: true }),
      payload.findGlobal({ slug: 'footer', depth: 0, overrideAccess: true }),
      payload.findGlobal({ slug: 'site-settings', depth: 0, overrideAccess: true }),
      payload.findGlobal({ slug: 'contact-settings', depth: 0, overrideAccess: true }),
    ]);
  } catch (error) {
    let cause: unknown = error;
    const seen = new Set<unknown>();
    while (cause && typeof cause === 'object' && !seen.has(cause)) {
      seen.add(cause);
      const nested = cause as { code?: string; cause?: unknown };
      if (nested.code === '42703' || nested.code === '42P01') throw new Error('Local database schema is behind this source. Stop other CMS processes, retain your database backup, run CMS_DB_PUSH=true pnpm --filter @red-clover/cms schema:sync, then retry content:export with CMS_DB_PUSH=false. Next.js Ready alone does not initialize Payload. No export files have been created.');
      cause = nested.cause;
    }
    throw error;
  }
}
const [pages, latestPages, studies, media, posts, header, footer, settings, contact] = await readExport();
if ([...pages, ...latestPages, ...studies].some(doc => doc.layoutVersion !== 2) || posts.some(doc => !doc.caseStudyMigratedAt)) throw new Error('Finish the local staging import before exporting. No production changes were made.');
if (!pages.some(doc => doc.pathname === '/' && doc._status === 'published')) throw new Error('Publish the intended local Home page before exporting.');

// A database record holds upload metadata, not the file bytes. Check all media
// before creating an export directory, so a missing folder/file leaves no stub.
function missingMedia(reason: string, details: string[]) {
  return new Error([
    reason,
    `Local media directory: ${localMediaDirectory}`,
    ...details.slice(0, 20),
    ...(details.length > 20 ? [`... and ${details.length - 20} more media records.`] : []),
    ...(media.some(doc => doc.filename === 'red-clover-launch-portfolio-sheet.webp') ? [
      'The original red-clover-launch-portfolio-sheet.webp seed image is bundled at apps/cms/src/seed-media/portfolio-source.webp. If this record still represents that original image, copy the bundled file into the local media directory using the recorded filename, without overwriting an existing file. See FIRST-LAUNCH.md for the command.',
    ] : []),
    'Recover the original uploaded files from your previous checkout or media backup, or set CMS_MEDIA_DIR to their existing absolute directory and retry.',
    'A database backup and a source ZIP do not back up CMS uploads; original bundled seed assets are a separate recovery source. Creating an empty media folder will not restore files. No export directory was created.',
  ].join('\n'));
}
const mediaSources: { doc: Record<string, any>; source: string }[] = [];
if (media.length) {
  let mediaRoot: string;
  try {
    mediaRoot = await realpath(localMediaDirectory);
    if (!(await stat(mediaRoot)).isDirectory()) throw new Error('Not a directory');
  } catch (error) {
    const code = (error as NodeJS.ErrnoException).code || 'not a directory';
    throw missingMedia(`Cannot open the local uploads directory (${code}); the database contains ${media.length} media record(s).`, media.map(doc => `Media ${doc.id}: ${JSON.stringify(doc.filename)}`));
  }
  const problems: string[] = [];
  for (const doc of media) {
    const label = `Media ${doc.id}: ${JSON.stringify(doc.filename)}`;
    if (typeof doc.filename !== 'string' || !doc.filename || ['.', '..'].includes(doc.filename) || path.basename(doc.filename) !== doc.filename || !/^[a-z0-9-]+$/i.test(String(doc.id))) {
      problems.push(`${label} — invalid filename or record ID`);
      continue;
    }
    try {
      const source = await realpath(path.join(mediaRoot, doc.filename));
      const relative = path.relative(mediaRoot, source);
      if (!relative || relative === '..' || relative.startsWith(`..${path.sep}`) || path.isAbsolute(relative)) {
        problems.push(`${label} — file points outside the media directory`);
        continue;
      }
      if (!(await stat(source)).isFile()) {
        problems.push(`${label} — not a regular file`);
        continue;
      }
      await access(source, constants.R_OK);
      mediaSources.push({ doc, source });
    } catch (error) {
      problems.push(`${label} — ${(error as NodeJS.ErrnoException).code || 'unreadable file'}`);
    }
  }
  if (problems.length) throw missingMedia(`${problems.length} uploaded file(s) could not be exported. No media records were skipped.`, problems);
  payload.logger.info(`Found ${mediaSources.length} readable uploaded files in ${mediaRoot}.`);
}

await mkdir(path.dirname(destination), { recursive: true, mode: 0o700 });
try {
  // Keep this exclusive: an existing folder may contain a complete or partial export.
  await mkdir(destination, { mode: 0o700 });
} catch (error) {
  if ((error as NodeJS.ErrnoException).code === 'EEXIST') {
    throw new Error([
      `Export destination already exists: ${destination}. Existing contents were left unchanged.`,
      'Schema synchronization does not clear export folders. From the project root, retry with a new directory:',
      'CMS_DB_PUSH=false CMS_EXPORT_DIR="$PWD/.local/content-export-$(date +%Y%m%d-%H%M%S)" pnpm --filter @red-clover/cms content:export',
      'After success, use the directory printed by the export for promote-local --export-dir.',
    ].join('\n'));
  }
  throw error;
}
await mkdir(path.join(destination, 'media'), { mode: 0o700 });
const assets = [];
for (const { doc, source } of mediaSources) {
  const bytes = await readFile(source);
  const file = `media/${doc.id}/${doc.filename}`;
  await mkdir(path.dirname(path.join(destination, file)), { recursive: true, mode: 0o700 });
  // Hash and write the same bytes, even if the source changes during the copy.
  await writeFile(path.join(destination, file), bytes, { mode: 0o600, flag: 'wx' });
  assets.push({ id: doc.id, filename: doc.filename, file, alt: doc.alt, mimeType: doc.mimeType, bytes: bytes.length, sha256: createHash('sha256').update(bytes).digest('hex'), url: doc.url });
}
const manifest = { format: 1, createdAt: new Date().toISOString(), pages, latestPages, studies, media: assets, globals: { header, footer, 'site-settings': settings, 'contact-settings': { ...contact, enabled: false } } };
await writeFile(path.join(destination, 'content.json'), JSON.stringify(manifest, null, 2), { mode: 0o600, flag: 'wx' });
payload.logger.info(`Exported ${pages.length} pages, ${studies.length} case studies and ${assets.length} uploads to ${destination}. Published content and current saved Page drafts are separate. Users, passwords and historical revisions are not exported. Contact delivery is disabled in this export.`);
process.exit(0);
