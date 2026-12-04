import assert from 'node:assert/strict';
import test from 'node:test';
import { galleryPresentation, sectionGallerySlides } from '../../apps/site/src/lib/gallery.ts';
import type { Page, Section } from '../../apps/site/src/lib/types.ts';

const work: Section = { blockType: 'gallery', gallery: { mode: 'inherit' }, intro: 'Six shipped sites, captured on a phone.' };
const home: Page = { title: 'Synthetic home', pathname: '/', layoutVersion: 2 };
const uploaded: Section = { blockType: 'gallery', gallery: { mode: 'images', slides: [
  { name: 'A model house', alt: 'A house model on a table', image: { url: '/api/media/file/model.webp', width: 320, height: 600 } },
] } };
const cms = 'https://cms.example.test';

test('Work inherits exactly what Home can render, including a gallery with no stored mode and older layouts', () => {
  const defaultGallery: Section = { blockType: 'gallery' };
  const defaults = sectionGallerySlides(defaultGallery, home);
  assert.equal(defaults.length, 6);
  assert.equal(new Set(defaults.map(slide => slide.name)).size, 6);
  assert.deepEqual(sectionGallerySlides(work, { ...home, sections: [defaultGallery] }), defaults);
  assert.deepEqual(sectionGallerySlides(work, { ...home, layoutVersion: 1 }), defaults);
  const authored = { ...home, sections: [work, uploaded] };
  assert.deepEqual(sectionGallerySlides(work, authored, cms), sectionGallerySlides(uploaded, authored, cms));
  const { slides, section } = galleryPresentation({ ...work, gallery: {} }, '/work', authored, cms);
  assert.equal(slides[0].src, cms + '/api/media/file/model.webp');
  assert.equal(slides[0].name, 'A model house');
  assert.doesNotMatch(section.intro || '', /six/i);
});

test('an empty or removed gallery stays empty and the old six-site introduction points to published work', () => {
  const empty: Section = { ...work, gallery: { mode: 'images', slides: [] } };
  assert.deepEqual(sectionGallerySlides(work, { ...home, sections: [], portfolioGallery: { mode: 'site' } }), []);
  assert.deepEqual(sectionGallerySlides(work, { ...home, sections: [empty, uploaded] }, cms), []);
  for (const source of [empty, { ...work, blockType: 'prose' } as Section]) {
    const result = galleryPresentation(source, '/work', { ...home, sections: [uploaded] }, cms);
    assert.deepEqual(result.slides, []);
    assert.equal(result.section.href, '/case-studies');
    assert.doesNotMatch(result.section.intro || '', /six/i);
    assert.equal(source.intro, work.intro);
  }
  const custom = { ...empty, intro: 'Our own introduction', href: '/about-us' };
  assert.equal(galleryPresentation(custom, '/work', home).section, custom);
});

test('the recognized launch sheet gets descriptive stock captions while edited captions and upload alternatives survive', () => {
  const names = ['Real estate site', 'Craft spirits brand', 'Building products manufacturer', 'Construction firm', 'Edited product caption', 'Client website'];
  const gallery: NonNullable<Section['gallery']> = {
    mode: 'sheet', sheet: { filename: 'red-clover-launch-portfolio-sheet.webp', url: '/api/media/file/sheet.webp', width: 3375, height: 1218 },
    cropWidthPx: 563, cropHeightPx: 1218, offsetPx: 562.5, direction: 'horizontal',
    slides: names.map((name, i) => ({ name, alt: `Editor's explanation for crop ${i}` })),
  };
  const section: Section = { blockType: 'gallery', gallery };
  const result = sectionGallerySlides(section, undefined, cms);
  assert.equal(result[4].name, names[4]);
  assert.equal(result[5].name, 'Farmhouse community and home pricing');
  assert.equal(result[5].alt, gallery.slides![5].alt);
  assert.equal(result[5].sheet?.index, 5);
  const custom = { ...gallery, sheet: { ...gallery.sheet, filename: 'different-sheet.webp' } };
  assert.deepEqual(sectionGallerySlides({ ...section, gallery: custom }, undefined, cms).map(slide => slide.name), names);
});
