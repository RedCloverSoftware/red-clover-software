import assert from 'node:assert/strict';
import { beforeEach, test } from 'node:test';
import { setImmediate } from 'node:timers/promises';
import { clientRequest, productionEnvironment } from './helpers.mjs';

productionEnvironment();
const { publicRead } = await import('../src/security/publicReads.ts');
let now = Date.UTC(2032, 0, 1);
beforeEach(t => {
  productionEnvironment();
  now += 60_000;
  t.mock.method(Date, 'now', () => now);
});
function request(path = '/api/pages', query = '', headers = {}, method = 'GET') {
  return clientRequest('203.0.113.10', `https://cms.example.test${path}${query}`, { method, headers });
}

test('public collection reads construct anonymous Local API calls with publication filters', async () => {
  for (const [path, collection, where, sort] of [
    ['/api/pages', 'pages', { _status: { equals: 'published' } }, ['pathname', 'id']],
    ['/api/case-studies', 'case-studies', { status: { equals: 'published' } }, ['-publishedAt', '-id']],
  ]) {
    let options;
    const payload = { async find(input) { options = input; return { docs: [], totalDocs: 0 }; } };
    const response = await publicRead(request(path, '?depth=0&limit=7&page=2', { authorization: 'Bearer never-forward-this' }), path, async () => payload);
    assert.equal(response.status, 200);
    assert.deepEqual(options, { overrideAccess: false, user: null, showHiddenFields: false, depth: 0, draft: false, collection, page: 2, limit: 7, pagination: true, sort, where });
    assert.equal(Object.hasOwn(options, 'req'), false);
  }
});

test('home readiness lookup is bounded and globals never include private Contact Settings', async () => {
  let options;
  const payload = {
    async find(input) { options = input; return { docs: [] }; },
    async findGlobal(input) { options = input; return { title: 'Public settings' }; },
  };
  assert.equal((await publicRead(request('/api/pages', '?where[pathname][equals]=/'), '/api/pages', async () => payload)).status, 200);
  assert.deepEqual(options.where, { _status: { equals: 'published' }, pathname: { equals: '/' } });
  assert.equal((await publicRead(request('/api/globals/site-settings', '?depth=0'), '/api/globals/site-settings', async () => payload)).status, 200);
  assert.deepEqual(options, { overrideAccess: false, user: null, showHiddenFields: false, depth: 0, draft: false, slug: 'site-settings' });
  assert.equal((await publicRead(request('/api/globals/contact-settings'), '/api/globals/contact-settings', async () => { assert.fail('private global loaded'); })).status, 404);
});

test('query allowlist rejects draft probes, arbitrary predicates, duplicate and excessive values before loading Payload', async () => {
  for (const query of ['?draft=true', '?where[_status][equals]=draft', '?where[or][0][id][equals]=1', '?where[pathname][equals]=/private', '?sort=-updatedAt', '?depth=3', '?depth=1&depth=0', '?limit=101', '?limit=0', '?limit=01', '?page=101', '?page=-1', '?locale=*', `?extra=${'a'.repeat(1024)}`]) {
    const response = await publicRead(request('/api/pages', query), '/api/pages', async () => { assert.fail('invalid query loaded Payload'); });
    assert.equal(response.status, 400, query);
  }
  assert.equal((await publicRead(request('/api/globals/header', '?limit=1'), '/api/globals/header', async () => { assert.fail('invalid global query'); })).status, 400);
});

test('cache coalesces ordinary bursts, expires, and applies CORS per response', async () => {
  let reads = 0;
  const load = async () => ({ async find() { reads++; return { docs: [{ title: `version-${reads}` }] }; } });
  const responses = await Promise.all(Array.from({ length: 5 }, () => publicRead(request('/api/pages', '?page=3', { origin: 'https://example.test' }), '/api/pages', load)));
  assert.equal(reads, 1);
  for (const response of responses) {
    assert.equal(response.status, 200);
    assert.equal(response.headers.get('access-control-allow-origin'), 'https://example.test');
    assert.equal(response.headers.get('access-control-allow-credentials'), null);
  }
  const hostile = await publicRead(request('/api/pages', '?page=3', { origin: 'https://attacker.test' }), '/api/pages', load);
  assert.equal(hostile.headers.get('access-control-allow-origin'), null);
  const head = await publicRead(request('/api/pages', '?page=3', {}, 'HEAD'), '/api/pages', load);
  assert.equal(await head.text(), '');
  assert.equal(reads, 1);
  now += 5001;
  assert.equal((await publicRead(request('/api/pages', '?page=3'), '/api/pages', load)).status, 200);
  assert.equal(reads, 2);
});

test('distinct read bursts allow two active DB reads, queue up to ten keys and reject excess', async () => {
  let release;
  const gate = new Promise(resolve => { release = resolve; });
  let active = 0;
  let maximum = 0;
  let reads = 0;
  const load = async () => ({ async find() { reads++; active++; maximum = Math.max(maximum, active); await gate; active--; return { docs: [] }; } });
  const pending = Array.from({ length: 12 }, (_, i) => publicRead(request('/api/pages', `?page=${20 + i}`), '/api/pages', load));
  await setImmediate();
  assert.equal(reads, 2);
  release();
  const responses = await Promise.all(pending);
  assert.equal(maximum, 2);
  assert.equal(responses.filter(response => response.status === 200).length, 10);
  assert.equal(responses.filter(response => response.status === 429).length, 2);
});

test('backend failures and oversized responses are generic, uncached, and release read slots', async () => {
  let calls = 0;
  const load = async () => ({ async find() { calls++; if (calls === 1) throw new Error('secret SQL and private draft'); return { docs: [] }; } });
  const response = await publicRead(request('/api/pages', '?page=55'), '/api/pages', load);
  assert.equal(response.status, 503);
  assert.doesNotMatch(await response.text(), /secret|SQL|draft/);
  assert.equal((await publicRead(request('/api/pages', '?page=55'), '/api/pages', load)).status, 200);
  assert.equal(calls, 2);
  const oversized = await publicRead(request('/api/pages', '?page=56'), '/api/pages', async () => ({ async find() { return { docs: ['x'.repeat(4 * 1024 * 1024)] }; } }));
  assert.equal(oversized.status, 503);
});
