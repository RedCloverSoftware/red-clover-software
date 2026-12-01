import assert from 'node:assert/strict';
import test from 'node:test';
import { siteOrigin, indexablePath } from '../../apps/site/src/lib/siteOrigin.mjs';
import { articleDates, articleSchema, breadcrumbSchema, canonicalPageUrl, jsonLd, publicDate, shareImageDetails, siteSchema } from '../../apps/site/src/lib/seo.ts';

const base = 'https://redcloversoftware.ca';

test('an unconfigured build cannot advertise localhost and malformed origins fail visibly', () => {
  assert.equal(siteOrigin(), `${base}/`);
  assert.equal(siteOrigin('http://127.0.0.1:4321'), 'http://127.0.0.1:4321/');
  for (const value of ['https://user:pass@redcloversoftware.ca', `${base}/subdir`, `${base}/?secret=x`, `${base}/#fragment`, 'http://redcloversoftware.ca', 'javascript:alert(1)']) assert.throws(() => siteOrigin(value));
});

test('canonical signals omit query/fragment and normalize page aliases without accepting another origin', () => {
  assert.equal(canonicalPageUrl('/services/web-apps/?email=private@example.test#message', base), `${base}/services/web-apps`);
  assert.equal(canonicalPageUrl('/services/index.html', base), `${base}/services`);
  assert.equal(canonicalPageUrl('/index.html', base), `${base}/`);
  for (const value of ['https://evil.test', '//evil.test', '/\\evil.test', '/bad\npath']) assert.throws(() => canonicalPageUrl(value, base));
});

test('sitemap keeps actual public work and services, excluding previews/errors and obsolete blog routes', () => {
  for (const path of ['/', '/services/web-apps', '/work', '/work/a-real-study', '/case-studies']) assert.equal(indexablePath(`${base}${path}`), true);
  for (const path of ['/preview', '/preview/', '/404', '/500', '/blog', '/blog/', '/blog/old-post']) assert.equal(indexablePath(`${base}${path}`), false);
});

test('structured text cannot close its script element, but remains the original plaintext after JSON parsing', () => {
  const malicious = { headline: '</script><img src=x onerror=alert(1)> & \u2028\u2029' };
  const output = jsonLd(malicious);
  assert.doesNotMatch(output, /[<>&\u2028\u2029]/);
  assert.deepEqual(JSON.parse(output), malicious);
});

test('article dates are sourced from valid CMS timestamps, never a rebuild or future/older edit', () => {
  const now = Date.parse('2026-11-12T18:00:00Z');
  assert.deepEqual(articleDates('2026-01-01T10:00:00Z', '2026-06-01T11:00:00-03:00', now), { published: '2026-01-01T10:00:00.000Z', modified: '2026-06-01T14:00:00.000Z' });
  assert.equal(articleDates('2026-06-01T00:00:00Z', '2026-01-01T00:00:00Z', now).modified, undefined);
  for (const value of [undefined, 'not-a-date', '2026-01-01', '2026-02-30T00:00:00Z', '2026-01-01T24:00:00Z', '2030-01-01T00:00:00Z']) assert.equal(publicDate(value, now), undefined);
});

test('share-image dimensions describe real bundled/custom images instead of asserting one size for every upload', () => {
  assert.deepEqual(shareImageDetails('/og-home.png', base), { url: `${base}/og-home.png`, alt: 'Red Clover Software', width: 1200, height: 630 });
  assert.deepEqual(shareImageDetails('https://payload.example.test/photo.webp', base, 'A real screenshot', 1000, 800), { url: 'https://payload.example.test/photo.webp', alt: 'A real screenshot', width: 1000, height: 800 });
  assert.equal(shareImageDetails('https://payload.example.test/photo.webp', base).width, undefined);
  assert.equal(shareImageDetails('javascript:alert(1)', base).url, `${base}/og-default.png`);
});

test('article and breadcrumb graphs link canonical identities without leaking withheld clients or inventing offer data', () => {
  const study = { title: 'Approved story', slug: 'approved-story', summary: 'Approved summary', nameWithheld: true, clientName: 'PRIVATE_NAME', clientLogo: { url: 'https://private.invalid/logo.png' }, publishedAt: '2025-01-01T12:00:00Z', updatedAt: '2025-02-01T12:00:00Z' };
  const article = articleSchema(study, base, 'https://payload.example.test/public.webp');
  const graph = siteSchema({ base, pathname: '/work/approved-story', title: study.title, description: study.summary, contactEmail: 'public@example.test' });
  const breadcrumb = breadcrumbSchema('/work/approved-story', study.title, base, { href: '/case-studies', label: 'Case Studies' });
  assert.deepEqual(article.mainEntityOfPage, { '@id': `${base}/work/approved-story#webpage` });
  assert.deepEqual(article.publisher, { '@id': `${base}/#organization` });
  assert.deepEqual(article.image, ['https://payload.example.test/public.webp']);
  assert.equal(graph['@graph'][2]['@id'], article.mainEntityOfPage['@id']);
  assert.deepEqual(breadcrumb.itemListElement.map(item => item.item), [`${base}/`, `${base}/case-studies`, `${base}/work/approved-story`]);
  assert.doesNotMatch(JSON.stringify([article, graph, breadcrumb]), /PRIVATE_NAME|private\.invalid|aggregateRating|priceRange|offers/);
});
