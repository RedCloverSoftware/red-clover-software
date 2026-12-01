import assert from 'node:assert/strict';
import test from 'node:test';
import { productionEnvironment } from './helpers.mjs';

productionEnvironment();
const { canonicalPath, publicMediaPath, hasPayloadCredentials, publicRequestHeadersOK, emptyReadBody, sameAdminOrigin } = await import('../src/security/httpBoundary.ts');

test('path canonicalization rejects ambiguous encodings without rejecting ordinary raster filenames', () => {
  assert.equal(canonicalPath(new Request('https://cms.example.test/api/media/file/Our%20team.png')), '/api/media/file/Our team.png');
  for (const path of ['/api%2fusers', '/api%252fusers', '/api/%5cusers', '/api/%00users', '/api/%ZZ', '/api//users']) {
    assert.equal(canonicalPath(new Request(`https://cms.example.test${path}`)), undefined, path);
  }
  for (const path of ['/api/media/file/team.png', '/api/media/file/Équipe (2).WEBP']) assert.equal(publicMediaPath(path), true);
  for (const path of ['/api/media/file/.private.png', '/api/media/file/folder/a.png', '/api/media/file/a.svg', '/api/media/file/a.png.js', '/api/media/file/a.avif']) assert.equal(publicMediaPath(path), false, path);
});

test('public URLs cannot tunnel server actions, method overrides or framework internal routing', () => {
  assert.equal(publicRequestHeadersOK(new Request('https://cms.example.test/api/pages')), true);
  for (const header of ['Next-Action', 'rsc', 'x-payload-http-method-override', 'x-http-method-override', 'x-middleware-subrequest', 'x-middleware-rewrite', 'x-invoke-path', 'x-matched-path', 'x-nextjs-data']) {
    assert.equal(publicRequestHeadersOK(new Request('https://cms.example.test/api/pages', { headers: { [header]: '' } })), false, header);
  }
});

test('credential presence, even empty, cannot take the anonymous route', () => {
  for (const headers of [{ authorization: '' }, { authorization: 'Bearer invalid' }, { cookie: 'payload-token=' }, { cookie: 'theme=dark; payload-token=abc' }]) assert.equal(hasPayloadCredentials(new Headers(headers)), true);
  assert.equal(hasPayloadCredentials(new Headers({ cookie: 'other-payload-token=abc; theme=dark' })), false);
});

test('read requests must not carry encoded or advertised bodies', () => {
  assert.equal(emptyReadBody(new Request('https://cms.example.test/api/pages', { headers: { 'content-length': '0' } })), true);
  for (const headers of [{ 'content-length': '1' }, { 'content-length': '00' }, { 'content-encoding': 'identity' }, { 'transfer-encoding': 'chunked' }]) assert.equal(emptyReadBody(new Request('https://cms.example.test/api/pages', { headers })), false);
});

test('production mutations require exactly the CMS origin, not public-site CORS', () => {
  assert.equal(sameAdminOrigin(new Headers({ origin: 'https://cms.example.test' })), true);
  for (const origin of ['https://example.test', 'https://cms.example.test.attacker.test', 'null']) assert.equal(sameAdminOrigin(new Headers({ origin })), false);
  assert.equal(sameAdminOrigin(new Headers()), false);
});
