import type { Media, Section, Showcase, Module, Gallery, StudioNote } from '../../../../packages/content/types.js';
export type { Media, Item, Section, Showcase, Module, GallerySlide, Gallery, StudioNote } from '../../../../packages/content/types.js';
export interface HeroLink {label: string; url: string;}
export interface Page {
  updatedAt?: string;
  title: string; pathname: string; eyebrow?: string; headline?: string; lede?: string;
  primaryLabel?: string; primaryHref?: string; leadImage?: Media | null;
  showHero?: boolean; heroLinks?: HeroLink[]; layoutVersion?: number;
  sections?: Section[]; showcase?: Showcase[]; portfolioGallery?: Gallery;
  modules?: Record<string, Module | {label: string; url?: string}[]>;
  serviceCard?: {heading?:string;description?:string;label?:string;hidden?:boolean;order?:number};
  metaTitle?: string; metaDescription?: string; shareImage?: Media | null;
}
export interface CaseStudy { updatedAt?: string; legacyPostSlug?: string; authorName?: string; topic?: string; showMeta?: boolean; showFacts?: boolean; title: string; slug: string; nameWithheld?: boolean; clientName?: string; clientLogo?: Media | null; sector?: string; summary: string; facts?: { scope?: string; stack?: string; timeline?: string; team?: string }; leadImage?: Media | null; brief?: string; stuck?: string; changed?: string; handOver?: string; metricsNote?: string; publishedAt?: string; metaTitle?: string; metaDescription?: string; shareImage?: Media | null; layoutVersion?: number; sections?: Section[]; showHero?: boolean; }

export interface Settings { contactEmail: string; location: string; instagramUrl?: string; linkedinUrl?: string; bookingStatus?: string; process?: {title:string;description:string}[]; serviceProcess?: Module; notFound?: Module; articleAside?: {blogEyebrow?:string;blogBody?:string;blogEmailLabel?:string;blogIndexLabel?:string;studyContactLabel?:string}; fieldNotes?: StudioNote[]; }
export interface NavLink { page?: {title: string; pathname: string} | number | null; url?: string; label?: string; title?: string; }
export interface HeaderContent { brandText?: string; brandAriaLabel?: string; navigation?: NavLink[]; fastLaneLink?: NavLink; contactLink?: NavLink; mobileFastLaneLabel?: string; mobileContactLabel?: string; menuLabel?: string; }
export interface FooterContent { signoff?: string; invitation?: string; emailButtonLabel?: string; brandText?: string; brandAriaLabel?: string; columns?: {heading: string; links?: NavLink[]; body?: string; showSocialLinks?: boolean}[]; copyrightName?: string; closingLine?: string; bottomLink?: NavLink; instagramLabel?: string; linkedinLabel?: string; }
