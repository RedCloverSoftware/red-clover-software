import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { beforeEach, test } from 'node:test';
import { productionEnvironment } from './helpers.mjs';

productionEnvironment();
const { Media } = await import('../src/collections/Media.ts');
const { protectMedia } = await import('../src/hooks/protectMedia.ts');
const { Users } = await import('../src/collections/Users.ts');
const { ContactSettings } = await import('../src/globals/ContactSettings.ts');
const { authenticated } = await import('../src/access/authenticated.ts');
const upload = Media.hooks.beforeOperation[0];
const updateSettings = ContactSettings.hooks.beforeChange[0];
const admin = { id: 7, collection: 'users' };
const status = expected => error => error.status === expected;
beforeEach(() => productionEnvironment());

test('future authentication collections cannot become CMS administrators and self-deletion stays denied', () => {
  assert.equal(authenticated({ req: { user: admin } }), true);
  for (const user of [null, { id: 7, collection: 'customers' }]) {
    assert.equal(authenticated({ req: { user } }), false);
    assert.equal(Users.access.delete({ req: { user } }), false);
  }
  assert.deepEqual(Users.access.delete({ req: { user: admin } }), { id: { not_equals: 7 } });
});

test('partial Contact Settings updates validate the merged enabled state', () => {
  const originalDoc = { enabled: true, recipientEmail: 'private@example.test', senderEmail: 'contact@example.test' };
  assert.throws(() => updateSettings({ originalDoc, data: { recipientEmail: '' } }), status(400));
  assert.throws(() => updateSettings({ originalDoc, data: { senderEmail: 'valid@other.test' } }), status(400));
  assert.deepEqual(updateSettings({ originalDoc, data: { recipientEmail: ' new@example.test ' } }), { recipientEmail: 'new@example.test' });
  assert.deepEqual(updateSettings({ originalDoc, data: { enabled: false, recipientEmail: '' } }), { enabled: false, recipientEmail: '' });
  assert.throws(() => updateSettings({ originalDoc: { enabled: false }, data: { enabled: true } }), status(400));
});

test('upload authorization and production replacement block before decoding bytes; alt-only edits remain allowed', async () => {
  const file = { data: Buffer.from('not an image'), name: 'image.png', mimetype: 'image/png' };
  await assert.rejects(upload({ operation: 'create', req: { file, user: null }, args: {} }), status(403));
  await assert.rejects(upload({ operation: 'update', req: { file, user: admin }, args: {} }), status(409));
  const args = { data: { alt: 'Updated description' } };
  assert.equal(await upload({ operation: 'update', req: { user: admin }, args }), args);
});

test('raster upload checks bytes, MIME and filename together, and rejects a damaged raster', async () => {
  const cases = [
    { data: Buffer.from('<svg xmlns="http://www.w3.org/2000/svg"/>'), name: 'innocent.png', mimetype: 'image/png' },
    { data: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), name: 'image.jpg', mimetype: 'image/jpeg' },
    { data: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), name: '../image.png', mimetype: 'image/png' },
    { data: Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]), name: 'damaged.png', mimetype: 'image/png' },
  ];
  for (const file of cases) await assert.rejects(upload({ operation: 'create', req: { file, user: admin }, args: {} }), status(400));
  const file = { data: await readFile(new URL('../src/seed-media/portfolio-source.webp', import.meta.url)), name: 'portfolio.webp', mimetype: 'image/webp' };
  const args = {};
  assert.equal(await upload({ operation: 'create', req: { file, user: admin }, args }), args);
});

function mediaPayload(overrides = {}) {
  return {
    async find(options) { assert.equal(options.overrideAccess, false); return { docs: [], hasNextPage: false }; },
    async findGlobal(options) { assert.equal(options.overrideAccess, false); return {}; },
    async findVersions(options) { assert.equal(options.overrideAccess, false); return { docs: [], hasNextPage: false }; },
    ...overrides,
  };
}

test('media deletion inspects drafts and saved versions, including later inventory pages', async () => {
  const draft = mediaPayload({ async find({ collection, draft, page }) { return { docs: collection === 'pages' && draft && page === 2 ? [{ leadImage: 42 }] : [], hasNextPage: collection === 'pages' && draft && page === 1 }; } });
  await assert.rejects(protectMedia({ id: 42, req: { payload: draft } }), status(409));
  const version = mediaPayload({ async findVersions() { return { docs: [{ version: { sections: [{ image: { id: 42 } }] } }], hasNextPage: false }; } });
  await assert.rejects(protectMedia({ id: 42, req: { payload: version } }), status(409));
  const global = mediaPayload({ async findGlobal({ slug }) { return slug === 'site-settings' ? { fieldNotes: [{ photo: 42 }] } : {}; } });
  await assert.rejects(protectMedia({ id: 42, req: { payload: global } }), status(409));
});

test('media retirement fails closed when the inventory is incomplete or unavailable', async () => {
  let pages = 0;
  const oversized = mediaPayload({ async find() { pages++; return { docs: [], hasNextPage: true }; } });
  await assert.rejects(protectMedia({ id: 42, req: { payload: oversized } }), status(409));
  assert.equal(pages, 10);
  const outage = new Error('database unavailable');
  await assert.rejects(protectMedia({ id: 42, req: { payload: mediaPayload({ async find() { throw outage; } }) } }), error => error === outage);
  await protectMedia({ id: 42, req: { payload: mediaPayload({ async find() { return { docs: [{ id: 42, relatedPage: 42 }], hasNextPage: false }; } }) } });
});
