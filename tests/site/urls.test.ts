import assert from 'node:assert/strict';
import test from 'node:test';
import { safeImageUrl, safeMarkdownUrl, publicMediaCrossOrigin } from '../../apps/site/src/lib/contentUrls.ts';
import { safeHref, resolveLink } from '../../apps/site/src/lib/navigation.ts';
import { expandTokens } from '../../apps/site/src/lib/contentTokens.ts';

test('CMS content cannot inject active schemes, external protocol-relative hosts, or credentialed URLs', () => {
  for (const value of ['javascript:alert(1)', 'data:text/html,<script>', '//evil.test/image', 'https://user:secret@example.test/image', 'https://example.test/\nattack', '/\\evil.test', 'http://example.test/image']) {
    assert.equal(safeHref(value), undefined, value);
    assert.equal(safeImageUrl(value), undefined, value);
    assert.equal(safeMarkdownUrl(value), undefined, value);
  }
  assert.equal(safeMarkdownUrl('mailto:hello@example.test?subject=hello%0d%0aBcc:evil'), undefined);
  assert.equal(safeHref('/contact-us'), '/contact-us');
  assert.equal(safeImageUrl('/assets/example.webp'), '/assets/example.webp');
  assert.equal(safeMarkdownUrl('#details'), '#details');
  assert.equal(safeMarkdownUrl('tel:+19025550100'), 'tel:+19025550100');
});

test('HTTP raster URLs are local-authoring-only and public CMS images omit browser cookies', () => {
  const local = 'http://127.0.0.1:3000';
  const production = 'https://cms.example.test';
  assert.equal(safeImageUrl('/api/media/file/example.webp', local), `${local}/api/media/file/example.webp`);
  assert.equal(safeImageUrl('http://127.0.0.1:3000/api/media/file/a.webp', production), undefined);
  assert.equal(safeImageUrl('http://other.test/a.webp', local), undefined);
  assert.equal(publicMediaCrossOrigin(`${production}/api/media/file/example.webp`, production), 'anonymous');
  assert.equal(publicMediaCrossOrigin('http://localhost:3000/api/media/file/a.webp', local), 'anonymous');
  assert.equal(publicMediaCrossOrigin('https://images.example.test/a.webp', production), undefined);
  assert.equal(publicMediaCrossOrigin(`${production}/api/media/1`, production), undefined);
});

test('legacy feed links change without hijacking individual legacy article redirects', () => {
  const fallback = { href: '/', label: 'Home' };
  assert.equal(resolveLink({ url: '/blog?category=all', label: 'Field Notes' }, fallback).href, '/case-studies?category=all');
  assert.equal(resolveLink({ url: '/blog/story', label: 'Field Notes' }, fallback).href, '/blog/story');
  assert.equal(resolveLink({ url: 'javascript:alert(1)', page: { pathname: '/work', title: 'Work' } }, fallback).href, '/work');
});

test('public editorial tokens expand recursively without exposing arbitrary settings', () => {
  const value = { body: '{{email}} {{recipientEmail}}', items: [{ title: '{{location}}' }] };
  assert.deepEqual(expandTokens(value, { contactEmail: 'hello@example.test', location: 'Halifax', recipientEmail: 'private@example.test' } as any), { body: 'hello@example.test {{recipientEmail}}', items: [{ title: 'Halifax' }] });
  assert.equal(value.body, '{{email}} {{recipientEmail}}');
});
