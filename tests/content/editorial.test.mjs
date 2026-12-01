import assert from 'node:assert/strict';
import test from 'node:test';
import { pagePathError, studySlugError } from '../../packages/content/routes.mjs';
import { resolvePageSections, resolveStudySections, resolveLegacyPostSections, renameFieldNotes, unifyStudyListings } from '../../packages/content/page-sections.mjs';

test('published paths cannot claim system routes, study details, or noncanonical URLs', () => {
  for (const path of ['/', '/services', '/services/accessibility', '/custom/landing-page', '/work', '/case-studies']) assert.equal(pagePathError(path), undefined, path);
  for (const path of ['/api', '/admin/users', '/assets/image', '/preview', '/privacy', '/privacy/policy', '/oauth2', '/work/client', '/blog/post', '/case-studies/story', '/UPPER', '/trailing/', '/a?x=1', '/a#b', '/a/../b', '//evil.test', '/a%2fb', '/'+ 'a'.repeat(241)]) assert.equal(typeof pagePathError(path), 'string', path);
  for (const slug of ['client', 'client-2']) assert.equal(studySlugError(slug), undefined);
  for (const slug of ['', 'Upper', 'two--words', '../path', 'a/b', 'a'.repeat(181)]) assert.equal(typeof studySlugError(slug), 'string', slug);
});

test('deleting every V2 section never resurrects legacy page, study, or post content', () => {
  const old = { layoutVersion: 2, sections: [], pathname: '/', modules: { studio: { heading: 'Deleted' } }, brief: 'Deleted', body: 'Deleted' };
  assert.deepEqual(resolvePageSections(old), []);
  assert.deepEqual(resolveStudySections(old), []);
  assert.deepEqual(resolveLegacyPostSections(old), []);
  assert.deepEqual(resolvePageSections({ ...old, sections: undefined }), []);
});

test('V2 ordering and intentionally empty copy survive without mutation', () => {
  const sections = [{ id: 'b', blockType: 'prose', heading: '', body: '' }, { id: 'a', blockType: 'features', items: [] }];
  const before = structuredClone(sections);
  assert.deepEqual(resolvePageSections({ layoutVersion: 2, sections }), before);
  assert.deepEqual(resolveStudySections({ layoutVersion: 2, sections }), before);
  assert.deepEqual(sections, before);
});

test('legacy migration keeps authored copy, changes feed identity, and drops only incompatible row IDs', () => {
  const source = [{ id: 'old-table-id', blockType: 'posts', heading: 'Our own words', limit: 4 }, { id: 'keep', blockType: 'prose', body: 'Keep me' }];
  const converted = unifyStudyListings(source);
  assert.deepEqual(converted, [{ blockType: 'caseStudies', heading: 'Our own words', limit: 4 }, source[1]]);
  assert.deepEqual(unifyStudyListings(converted), converted);
  assert.equal(source[0].id, 'old-table-id');
  const renamed = renameFieldNotes({ heading: 'Field Notes', href: '/blog', url: '/blog/client', id: 'Field Notes', filename: 'Field Notes.png', slug: 'field-notes' });
  assert.deepEqual(renamed, { heading: 'Case Studies', href: '/case-studies', url: '/blog/client', id: 'Field Notes', filename: 'Field Notes.png', slug: 'field-notes' });
});

test('legacy contact migration does not duplicate an already authored contact form', () => {
  const authored = { blockType: 'contactForm', heading: 'Authored heading', submitLabel: 'Talk to us' };
  const result = resolvePageSections({ pathname: '/contact-us', sections: [authored] });
  assert.deepEqual(result.filter(section => section.blockType === 'contactForm'), [authored]);
  assert.equal(resolvePageSections({ pathname: '/contact-us' }).filter(section => section.blockType === 'contactForm').length, 1);
});
