/** First-launch import into an EMPTY CMS using the deployed Payload schema. */
import { createHash } from 'node:crypto';
import path from 'node:path';
import { getPayload } from 'payload';
import { S3Client, GetObjectCommand, DeleteObjectCommand } from '@aws-sdk/client-s3';
import config from './payload.config';
import { contactEmail } from './contact/validation';

type Doc = Record<string, any>;
class ImportError extends Error { constructor(message: string) { super(message); this.name = 'ImportError'; } }
const bucket = process.env.S3_BUCKET;
const key = process.env.CONTENT_IMPORT_KEY || '';
const expected = process.env.CONTENT_IMPORT_SHA256 || '';
if (process.env.NODE_ENV !== 'production' || !bucket || !/^_promotions\/[a-f0-9]{32}\/request.json$/.test(key) || !/^[a-f0-9]{64}$/.test(expected)) throw new ImportError('Import requires the production task and a valid staged request.');
const prefix = key.slice(0, key.lastIndexOf('/') + 1);
const transferID = prefix.split('/')[1];
const s3 = new S3Client({ region: process.env.S3_REGION, maxAttempts: 2 });
const hash = (bytes: Uint8Array | string) => createHash('sha256').update(bytes).digest('hex');
const uploaded = new Set<string>();

async function read(key: string, max: number) {
  const result = await s3.send(new GetObjectCommand({ Bucket: bucket, Key: key }));
  if (!result.Body || result.ContentLength == null || result.ContentLength > max) throw new ImportError('Missing or oversized staged file.');
  const bytes = await result.Body.transformToByteArray();
  if (bytes.length > max) throw new ImportError('Oversized staged file.');
  return Buffer.from(bytes);
}

try {
  // ECS supplies the same origin used by Payload and the stack's CmsUrl output.
  // A separate first-launch CMS must not write links to the old CMS hostname.
  const cmsOrigin = (process.env.CMS_PUBLIC_URL || '').replace(/\/$/, '');
  if (!/^https:\/\/[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.redcloversoftware\.ca$/.test(cmsOrigin)) throw new ImportError('CMS_PUBLIC_URL must be the HTTPS CMS origin supplied by the deployed stack.');
  const bytes = await read(key, 25 * 1024 * 1024);
  if (hash(bytes) !== expected) throw new ImportError('Staged request checksum mismatch.');
  const request = JSON.parse(bytes.toString('utf8'));
  const manifest: Doc = request.content;
  const fingerprint = hash(JSON.stringify(manifest));
  if (manifest?.format !== 1 || !['pages', 'latestPages', 'studies', 'media'].every(field => Array.isArray(manifest[field])) || !manifest.globals) throw new ImportError('Invalid export format.');
  if (!contactEmail(request.admin?.email) || typeof request.admin?.password !== 'string' || request.admin.password.length < 16 || typeof request.admin.name !== 'string' || !request.admin.name.trim()) throw new ImportError('A production administrator with a password of at least 16 characters is required.');
  if ([...manifest.pages, ...manifest.latestPages, ...manifest.studies].some(doc => doc.layoutVersion !== 2)) throw new ImportError('Exported content has not completed the local staging upgrade.');
  const payload = await getPayload({ config });
  const done = await payload.find({ collection: 'content-imports', where: { fingerprint: { equals: fingerprint } }, limit: 1, overrideAccess: true });
  if (done.totalDocs) {
    console.info('This exact content export was already committed. No content or administrator credentials were replaced.');
    s3.destroy(); process.exit(0);
  }
  for (const collection of ['users', 'pages', 'posts', 'case-studies', 'media', 'content-imports'] as const) {
    const found = await payload.find({ collection, limit: 1, depth: 0, overrideAccess: true });
    if (found.totalDocs) throw new ImportError(`Target ${collection} is not empty. First-launch import refuses to overwrite it.`);
  }
  // Validate every staged file before the first editorial database write.
  for (const asset of manifest.media) {
    if (typeof asset.filename !== 'string' || path.basename(asset.filename) !== asset.filename || !/^[a-z0-9-]+$/i.test(String(asset.id)) || asset.file !== `media/${asset.id}/${asset.filename}` || !Number.isInteger(asset.bytes) || asset.bytes < 1 || asset.bytes > 64 * 1024 * 1024) throw new ImportError('Invalid media manifest.');
    const file = await read(prefix + asset.file, 64 * 1024 * 1024);
    if (file.length !== asset.bytes || hash(file) !== asset.sha256) throw new ImportError('A staged media checksum does not match.');
  }
  const mediaIDs = new Map<string, number | string>();
  const pageIDs = new Map<string, number | string>();
  const mediaKeys = new Set(['image', 'photo', 'sheet', 'leadImage', 'shareImage', 'clientLogo', 'heroImage']);
  const linkKeys = new Set(['href', 'url', 'primaryHref', 'externalUrl', 'postUrl']);
  const replacements: [string, string][] = [];
  function transform(value: any, field = ''): any {
    if (mediaKeys.has(field) || field === 'page') {
      if (value == null || value === '') return null;
      const id = typeof value === 'object' ? value.id : value;
      const mapped = (field === 'page' ? pageIDs : mediaIDs).get(String(id));
      if (mapped == null) throw new ImportError(`Unresolved ${field} relationship; no content was committed.`);
      return mapped;
    }
    if (typeof value === 'string') {
      for (const [old, next] of replacements) value = value.split(old).join(next);
      if (linkKeys.has(field)) {
        value = value.replace(/^https?:\/\/(localhost|127\.0\.0\.1):3000(?=\/|$)/, cmsOrigin);
        value = value.replace(/^https?:\/\/(localhost|127\.0\.0\.1):4321(?=\/|$)/, 'https://redcloversoftware.ca');
      }
      return value;
    }
    if (Array.isArray(value)) return value.map(item => transform(item));
    if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).filter(([name]) => !['id', 'createdAt', 'updatedAt', 'globalType', 'legacyPostId'].includes(name)).map(([name, item]) => [name, transform(item, name)]));
    return value;
  }
  const transactionID = await payload.db.beginTransaction();
  if (!transactionID) throw new ImportError('Database transaction could not start.');
  let commitAttempted = false;
  try {
    const req = { transactionID };
    for (const asset of manifest.media) {
      const data = await read(prefix + asset.file, 64 * 1024 * 1024);
      if (hash(data) !== asset.sha256) throw new ImportError('Media changed during import.');
      const filename = `${transferID}-${asset.id}-${asset.filename}`;
      uploaded.add(filename);
      const saved = await payload.create({ collection: 'media', data: { alt: asset.alt }, file: { data, mimetype: asset.mimeType, name: filename, size: data.length }, overrideAccess: true, req });
      if (!saved.filename) throw new ImportError('Upload did not return a filename.');
      uploaded.add(saved.filename);
      mediaIDs.set(String(asset.id), saved.id);
      const target = `${cmsOrigin}/api/media/file/${encodeURIComponent(saved.filename)}`;
      const oldPath = `/api/media/file/${encodeURIComponent(asset.filename)}`;
      const alternatives = [asset.url, `http://localhost:3000${oldPath}`, `http://127.0.0.1:3000${oldPath}`, oldPath, `/api/media/file/${asset.filename}`];
      for (const old of alternatives) if (typeof old === 'string' && old) replacements.push([old, target]);
    }
    replacements.sort((a, b) => b[0].length - a[0].length);
    for (const page of manifest.pages) {
      const saved = await payload.create({ collection: 'pages', data: transform(page), draft: page._status !== 'published', overrideAccess: true, req });
      pageIDs.set(String(page.id), saved.id);
    }
    for (const draft of manifest.latestPages.filter((doc: Doc) => doc._status === 'draft')) {
      const id = pageIDs.get(String(draft.id));
      if (id == null) throw new ImportError('Saved draft has no matching Page.');
      await payload.update({ collection: 'pages', id, data: { ...transform(draft), _status: 'draft' }, draft: true, overrideAccess: true, req });
    }
    for (const study of manifest.studies) await payload.create({ collection: 'case-studies', data: transform(study), overrideAccess: true, req });
    for (const slug of ['header', 'footer', 'site-settings', 'contact-settings'] as const) {
      if (!manifest.globals[slug]) throw new ImportError(`Missing ${slug} in the export.`);
      const data = transform(manifest.globals[slug]);
      if (slug === 'contact-settings') data.enabled = false;
      await payload.updateGlobal({ slug, data, overrideAccess: true, req });
    }
    await payload.create({ collection: 'users', data: { name: request.admin.name, email: request.admin.email, password: request.admin.password }, overrideAccess: true, req });
    await payload.create({ collection: 'content-imports', data: { fingerprint, sourceCreatedAt: manifest.createdAt, finishedAt: new Date().toISOString() }, overrideAccess: true, req });
    commitAttempted = true;
    await payload.db.commitTransaction(transactionID);
  } catch (error) {
    if (commitAttempted) throw new ImportError('Commit result is uncertain. Media was retained. Retry the same export: its transactional receipt prevents duplicate imports or changed credentials.');
    await payload.db.rollbackTransaction(transactionID);
    // S3 is outside PostgreSQL transactions. Delete only this attempt's unique
    // uploaded keys; staged originals remain available for diagnosis/retry.
    for (const filename of uploaded) if (filename.startsWith(transferID + '-')) {
      try { await s3.send(new DeleteObjectCommand({ Bucket: bucket, Key: filename })); }
      catch { console.error('A rolled-back upload could not be removed; inspect the transfer prefix before cleanup.'); }
    }
    throw error;
  }
  console.info(`Imported ${manifest.pages.length} pages, ${manifest.studies.length} case studies, ${manifest.media.length} uploads, globals and current saved drafts. Production admin created. Contact delivery remains disabled until reviewed in production.`);
  s3.destroy(); process.exit(0);
} catch (error) {
  // Do not print Payload validation data or AWS responses containing the staged
  // administrator password or private contact settings.
  console.error(error instanceof ImportError ? error.message : `Content import failed (${error instanceof Error ? error.name : 'unknown error'}). Inspect export completeness, schema and permissions. No request data is logged.`);
  s3.destroy(); process.exit(1);
}
