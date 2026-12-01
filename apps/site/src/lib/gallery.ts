import { mediaUrl } from './cms';
import { screenshots } from './content';
import type { Gallery, Page, Section } from './types';

export type WorkSlide = {src: string; alt: string; name: string; width: number; height: number; sheet?: {
  sourceWidth: number; sourceHeight: number; direction: 'horizontal'|'vertical'; offsetPx: number; index: number;
}};

// Shipped captures live in Astro's public directory and travel with every zip.
// Uploaded galleries are authoritative, including an intentionally empty list.
// Only the explicit site/inherit modes use the shipped captures.
export function gallerySlides(page?: Page, cmsOrigin?: string): WorkSlide[] {
  const gallery: Gallery | undefined = page?.portfolioGallery;
  if (!gallery || gallery.mode === 'inherit' || gallery.mode === 'site') return screenshots.map(s => ({...s,width:563,height:1218}));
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
    return slides.map((slide, index) => ({src:url, name:slide.name,alt:slide.alt,width:cropW,height:cropH,
      sheet: {sourceWidth:w, sourceHeight:h,direction,offsetPx:offset,index}}));
  }
  const slides = gallery.slides.flatMap(slide => {
    const image = slide.image && typeof slide.image === 'object' ? slide.image : undefined;
    const src = mediaUrl(image, cmsOrigin);
    return src ? [{src,name:slide.name,alt:slide.alt,width:image?.width || 563,height:image?.height || 1218}] : [];
  });
  return slides;
}

/** Resolve each block independently; Work may inherit the first Home gallery. */
export function sectionGallerySlides(section: Section, home?: Page, cmsOrigin?: string): WorkSlide[] {
  let gallery = section.gallery;
  if (gallery?.mode === 'inherit' || (!gallery?.mode && section.inheritHomeGallery)) {
    if (!home?.pathname) return [];
    const homeSection = home?.layoutVersion === 2 ? home.sections?.find(block => block.blockType === 'gallery' && block.gallery?.mode !== 'inherit') : undefined;
    gallery = homeSection?.gallery ?? (home?.layoutVersion === 2 ? {mode:'images', slides:[]} : home?.portfolioGallery);
  }
  return gallerySlides({portfolioGallery: gallery} as Page, cmsOrigin);
}
