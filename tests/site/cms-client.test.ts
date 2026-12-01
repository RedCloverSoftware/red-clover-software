import assert from 'node:assert/strict';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import test, { type TestContext } from 'node:test';
import { createCmsClient } from '../../apps/site/src/lib/cmsClient.ts';

const defaults = { contactEmail: 'public@example.test', location: 'Test studio' };
async function fixture(t: TestContext, respond: (url: URL, req: IncomingMessage, res: ServerResponse) => void) {
  const server = createServer((req, res) => respond(new URL(req.url!, 'http://fixture.test'), req, res));
  await new Promise<void>(resolve => server.listen(0, '127.0.0.1', resolve));
  t.after(() => new Promise<void>((resolve, reject) => { server.closeAllConnections(); server.close(error => error ? reject(error) : resolve()); }));
  return `http://127.0.0.1:${(server.address() as { port: number }).port}`;
}
function json(res: ServerResponse, body: unknown, status = 200) { res.writeHead(status, { 'Content-Type': 'application/json' }); res.end(JSON.stringify(body)); }

test('public reader fetches every page, asks for published content, and never sends credentials', async t => {
  const requests: URL[] = [];
  const endpoint = await fixture(t, (url, req, res) => {
    requests.push(url);
    assert.equal(req.headers.authorization, undefined);
    assert.equal(req.headers.cookie, undefined);
    const page = Number(url.searchParams.get('page'));
    json(res, { docs: [{ title: `Page ${page}`, pathname: `/page-${page}` }], hasNextPage: page === 1, nextPage: page === 1 ? 2 : null });
  });
  const client = createCmsClient({ endpoint, required: true, defaults });
  const [first, second] = await Promise.all([client.getPages(), client.getPages()]);
  assert.deepEqual(first.map(page => page.pathname), ['/page-1', '/page-2']);
  assert.deepEqual(second, first);
  assert.equal(requests.length, 2, 'concurrent renders share a build-scoped read');
  assert.ok(requests.every(url => url.searchParams.get('where[_status][equals]') === 'published'));
  assert.ok(requests.every(url => url.searchParams.get('depth') === '2' && url.searchParams.get('limit') === '100'));
});

test('Case Studies use their own publication field and legacy alias validation', async t => {
  const endpoint = await fixture(t, (url, _req, res) => {
    assert.equal(url.pathname, '/api/case-studies');
    assert.equal(url.searchParams.get('where[status][equals]'), 'published');
    assert.equal(url.searchParams.has('where[_status][equals]'), false);
    json(res, { docs: [{ title: 'Story', slug: 'story', summary: 'A story', legacyPostSlug: '../unsafe' }], hasNextPage: false, nextPage: null });
  });
  await assert.rejects(createCmsClient({ endpoint, required: true, defaults }).getStudies(), /invalid slug/);
});

test('production publication aborts on unavailable or malformed CMS data instead of publishing fallback content', async t => {
  for (const [body, status, expected] of [[{}, 503, /CMS 503/], [{ docs: null }, 200, /no document list/], [{ docs: [{ pathname: '/admin' }], hasNextPage: false }, 200, /invalid pathname/]] as const) {
    const endpoint = await fixture(t, (_url, _req, res) => json(res, body, status));
    await assert.rejects(createCmsClient({ endpoint, required: true, defaults }).getPages(), expected);
  }
});

test('bad pagination fails visibly instead of hanging or silently truncating the published site', async t => {
  for (const nextPage of [1, 0, null, 1.5, '2']) {
    const endpoint = await fixture(t, (_url, _req, res) => json(res, { docs: [], hasNextPage: true, nextPage }));
    await assert.rejects(createCmsClient({ endpoint, required: true, defaults }).getPages(), /invalid pagination/);
  }
  const endpoint = await fixture(t, (_url, _req, res) => json(res, { docs: [], nextPage: null }));
  await assert.rejects(createCmsClient({ endpoint, required: true, defaults }).getPages(), /invalid pagination/);
});

test('only explicit offline mode falls back; development does not retain stale published documents', async t => {
  const endpoint = await fixture(t, (_url, _req, res) => json(res, {}, 503));
  t.mock.method(console, 'warn', () => {});
  assert.deepEqual(await createCmsClient({ endpoint, required: false, defaults }).getPages(), []);
  assert.deepEqual(await createCmsClient({ endpoint, required: false, defaults }).getSettings(), defaults);
  let revision = 0;
  const live = await fixture(t, (_url, _req, res) => json(res, { docs: [{ title: `Revision ${++revision}`, pathname: '/authored' }], hasNextPage: false, nextPage: null }));
  const client = createCmsClient({ endpoint: live, required: true, defaults, development: true });
  assert.equal((await client.getPages())[0].title, 'Revision 1');
  assert.equal((await client.getPages())[0].title, 'Revision 2');
});

test('required Home and Contact pages must exist in the published CMS results', async t => {
  const endpoint = await fixture(t, (_url, _req, res) => json(res, { docs: [], hasNextPage: false, nextPage: null }));
  const production = createCmsClient({ endpoint, required: true, defaults });
  for (const pathname of ['/', '/contact-us']) {
    await assert.rejects(production.getPage(pathname), /Publish the CMS Page/);
  }
  assert.equal(await createCmsClient({ endpoint, required: false, defaults }).getPage('/contact-us'), undefined);
});
