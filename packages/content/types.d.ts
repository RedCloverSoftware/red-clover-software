// Shared editorial contract. Kept independent of either application runtime.
export interface Media { url?: string | null; filename?: string | null; alt?: string | null; width?: number | null; height?: number | null; }
export interface Item { title?: string; description?: string; question?: string; answer?: string; label?: string; href?: string; }
export interface Section {
  id?: string;
  // posts is a read-only compatibility value, normalized to caseStudies before rendering.
  blockType: 'prose' | 'features' | 'steps' | 'faq' | 'callout' | 'stats' | 'gallery' | 'serviceCards' | 'products' | 'caseStudies' | 'posts' | 'studioNotes' | 'contactForm' | 'ticker';
  eyebrow?: string; heading?: string; body?: string; intro?: string; items?: Item[]; label?: string; href?: string;
  anchor?: string; theme?: 'paper' | 'ink'; variant?: 'default' | 'feature';
  gallery?: Gallery; aside?: Module; showTeasers?: boolean; inheritHomeGallery?: boolean;
  serviceMode?: 'all' | 'selected'; servicePaths?: {pathname: string}[];
  products?: Showcase[];
  limit?: number; emptyHeading?: string; emptyBody?: string; actionLabel?: string;
  notesSource?: 'shared' | 'custom'; notes?: StudioNote[]; compact?: boolean;
  submitLabel?: string;
}
export interface Showcase { name: string; story: string; technicalNotes?: { label: string }[]; image?: Media | null; externalUrl?: string; }
export interface Module { eyebrow?: string; heading?: string; lede?: string; body?: string; label?: string; href?: string; items?: {title: string; description?: string; label?: string; href?: string}[]; }
export interface GallerySlide { name: string; alt: string; image?: Media | null; }
export interface Gallery { mode?: 'inherit' | 'site' | 'sheet' | 'images'; sheet?: Media | null; direction?: 'horizontal' | 'vertical'; offsetPx?: number; cropWidthPx?: number; cropHeightPx?: number; slides?: GallerySlide[]; }
export interface StudioNote { photo?: Media | null; caption: string; postUrl?: string; }
