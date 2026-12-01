import type { Section } from './types.js';
/** Resolve authored V2 sections or convert legacy fields. V2 `[]` is intentional and never falls back. */
export function resolvePageSections(page?: unknown, settings?: unknown): Section[];
/** Starter copy for a new page, not a replacement for authored or unpublished CMS content. */
export function initialPageSections(pathname: string, settings?: unknown): Section[];
/** Apply the same V2/legacy boundary to Case Studies as to Pages. */
export function resolveStudySections(study?: unknown, settings?: unknown): Section[];
/** Compatibility conversion for the hidden posts archive; does not publish the result. */
export function resolveLegacyPostSections(post?: unknown, settings?: unknown): Section[];
/** Normalize legacy posts listing blocks to the sole Case Studies publication source. */
export function unifyStudyListings(sections?: Section[]): Section[];
export function defaultContactForm(): Section;
/** Rename old Field Notes wording during legacy conversion without mutating the input. */
export function renameFieldNotes<T>(value: T): T;
