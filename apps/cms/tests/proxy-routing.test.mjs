import assert from 'node:assert/strict';
import { test } from 'node:test';
import { productionEnvironment } from './helpers.mjs';

productionEnvironment();
process.env.CMS_ADMIN_GATE_ENABLED = 'false';
const { proxy } = await import('../src/proxy.ts');
function request(path, method = 'GET', headers = {}) {
  return new Request(`https://cms.example.test${path}`, { method, headers });
}

test('the actual Next proxy keeps the narrow public surface usable with administration closed', async () => {
  for (const [path, method] of [
    ['/api/pages', 'GET'], ['/api/case-studies', 'HEAD'], ['/api/globals/header', 'GET'],
    ['/api/globals/footer', 'GET'], ['/api/globals/site-settings', 'GET'],
    ['/api/media/file/team.webp', 'GET'], ['/api/health', 'GET'],
    ['/api/contact', 'POST'], ['/api/contact', 'OPTIONS'],
  ]) {
    const response = await proxy(request(path, method));
    assert.equal(response.status, 200, `${method} ${path}`);
    assert.equal(response.headers.get('x-middleware-next'), '1');
  }
});

test('closed administration denies private collections, CMS writes and disguised asset paths', async () => {
  for (const [path, method] of [
    ['/admin', 'GET'], ['/admin/login', 'GET'], ['/admin/export.csv', 'GET'],
    ['/api/users/login', 'POST'], ['/api/users/forgot-password', 'POST'],
    ['/api/globals/contact-settings', 'GET'], ['/api/contact-rate-limits', 'GET'],
    ['/api/content-imports', 'GET'], ['/api/posts', 'GET'], ['/api/media', 'GET'],
    ['/api/pages', 'POST'], ['/api/pages/1', 'DELETE'], ['/api/contact', 'GET'],
    ['/api/media/file/a.svg', 'GET'], ['/api/media/file/a.webp/anything', 'GET'],
  ]) {
    const response = await proxy(request(path, method, { 'x-amzn-oidc-data': 'forged-identity' }));
    assert.equal(response.status, 403, `${method} ${path}`);
    assert.equal(response.headers.get('x-middleware-next'), null);
  }
});

test('credential-bearing public reads cannot bypass the closed gate', async () => {
  for (const path of ['/api/pages', '/api/globals/site-settings', '/api/media/file/team.png']) {
    for (const headers of [{ authorization: '' }, { cookie: 'payload-token=stale-session' }]) assert.equal((await proxy(request(path, 'GET', headers))).status, 403);
  }
  // These public handlers explicitly ignore Payload credentials.
  assert.equal((await proxy(request('/api/health', 'GET', { authorization: 'irrelevant' }))).status, 200);
  assert.equal((await proxy(request('/api/contact', 'POST', { cookie: 'payload-token=irrelevant' }))).status, 200);
});

test('the proxy rejects action tunnels and ambiguous paths before dispatch', async () => {
  for (const [path, method, headers] of [
    ['/api/pages', 'GET', { 'next-action': 'action-id' }],
    ['/api/contact', 'POST', { 'x-payload-http-method-override': 'DELETE' }],
    ['/api/media/file/team.png', 'GET', { 'x-middleware-subrequest': 'proxy' }],
    ['/api/pages', 'GET', { 'content-length': '1' }],
    ['/api%2fusers', 'GET', {}],
  ]) assert.equal((await proxy(request(path, method, headers))).status, 400);
  for (const path of ['/api/graphql', '/api/graphql-playground', '/api/og', '/_next/image', '/api/users/first-register', '/admin/create-first-user']) assert.equal((await proxy(request(path))).status, 404, path);
});
