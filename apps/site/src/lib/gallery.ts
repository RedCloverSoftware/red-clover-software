import { resolvePageSections } from '../../../../packages/content/page-sections.mjs';
import { mediaUrl } from './contentUrls';
import { screenshots } from './content';
import type { Gallery, Page, Section } from './types';

export type WorkSlide = {src: string; alt: string; name: string; width: number; height: number; sheet?: {
  sourceWidth: number; sourceHeight: number; direction: 'horizontal'|'vertical'; offsetPx: number; index: number;
}};

// Shipped captures live in Astro's public directory and travel with every zip.
// Uploaded galleries are authoritative, including an intentionally empty list.
// Only the explicit site/inherit modes use the shipped captures.
export function gallerySlides(page?: Pick<Page, 'portfolioGallery'>, cmsOrigin?: string): WorkSlide[] {
  const gallery: Gallery | undefined = page?.portfolioGallery;
  if (!gallery || gallery.mode === 'inherit' || gallery.mode === 'site' || (!gallery.mode && !gallery.sheet && !gallery.slides?.length)) {
    return screenshots.map(s => ({...s, height:1218}));
  }
  if (!gallery.slides?.length) return [];
  if (gallery.mode === 'sheet') {
    const image = gallery.sheet && typeof gallery.sheet === 'object' ? gallery.sheet : undefined;
    const url = mediaUrl(image, cmsOrigin);
    const w = image?.width || 0; const h = image?.height || 0;
    const cropW = Number(gallery.cropWidthPx); const cropH = Number(gallery.cropHeightPx);
    const offset = Number(gallery.offsetPx); const direction = gallery.direction || 'horizontal';
    if (!url || !(w > 0 && h > 0 && cropW > 0 && cropH > 0 && offset > 0)) return [];
    const slides = gallery.slides.filter((_, index) =>
      direction === 'horizontal' ? index * offset + cropW <= w + 1 : index * offset + cropH <= h + 1);
    if (!slides.length) return [];
    // Older installations may still publish the original launch sheet. Only
    // replace stock captions for the known crops; an editor's own copy wins.
    const stockNames = ['Real estate site', 'Craft spirits brand', 'Building products manufacturer', 'Construction firm', 'Craft distillery', 'Client website'];
    const launchSheet = image?.filename === 'red-clover-launch-portfolio-sheet.webp' &&
      w === 3375 && h === 1218 && direction === 'horizontal' && cropW === 563 && cropH === 1218 &&
      offset === 562.5 && slides.length === stockNames.length;
    return slides.map((slide, index) => ({
      src: url, name: launchSheet && slide.name === stockNames[index] ? screenshots[index].name : slide.name,
      alt: slide.alt, width: cropW, height: cropH, sheet: {sourceWidth:w, sourceHeight:h,direction,offsetPx:offset,index},
    }));
  }
  const slides = gallery.slides.flatMap(slide => {
    const image = slide.image && typeof slide.image === 'object' ? slide.image : undefined;
    const src = mediaUrl(image, cmsOrigin);
    return src ? [{src,name:slide.name,alt:slide.alt,width:image?.width || 563,height:image?.height || 1218}] : [];
  });
  return slides;
}

function inheritsHome(section: Section) {
  return section.gallery?.mode === 'inherit' || (!section.gallery?.mode && section.inheritHomeGallery);
}

/** Use the same effective section as Home itself, including legacy conversion. */
export function sectionGallerySlides(section: Section, home?: Page, cmsOrigin?: string): WorkSlide[] {
  if (inheritsHome(section)) {
    if (!home?.pathname) return [];
    const source = resolvePageSections(home).find(block => block.blockType === 'gallery' && !inheritsHome(block));
    if (!source) return [];
    return gallerySlides({ portfolioGallery: source.gallery }, cmsOrigin);
  }
  return gallerySlides({ portfolioGallery: section.gallery }, cmsOrigin);
}

/** Only the shipped Work introduction promises a fixed count. Custom copy stays authored. */
export function galleryPresentation(section: Section, pathname: string, home?: Page, cmsOrigin?: string) {
  // A legacy Work group can be present with only empty Payload defaults.
  const unconfiguredWork = pathname === '/work' && !section.gallery?.mode && !section.gallery?.sheet && !section.gallery?.slides?.length;
  const slides = section.blockType === 'gallery'
    ? sectionGallerySlides(unconfiguredWork ? { ...section, inheritHomeGallery: true } : section, home, cmsOrigin) : [];
  if (pathname !== '/work' || (section.blockType !== 'gallery' && section.blockType !== 'prose') ||
      section.intro?.trim() !== 'Six shipped sites, captured on a phone.' || slides.length === 6) return { section, slides };
  if (slides.length) return { section: { ...section, intro: 'Selected client websites, captured on a phone.' }, slides };
  return {
    section: {
      ...section, intro: 'Explore the studio’s client projects in the case studies.',
      body: section.body?.trim() === 'Actual pages, captured at launch. The live sites may have changed since.' ? undefined : section.body,
      ...(section.label && section.href ? {} : { label: 'Read the case studies', href: '/case-studies' }),
    }, slides,
  };
}
