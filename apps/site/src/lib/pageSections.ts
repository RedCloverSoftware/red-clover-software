import { resolvePageSections } from '../../../../packages/content/page-sections.mjs';
import type { Page, Section, Settings } from './types';

/** One contract for legacy pages, the staging import, and the ordered editor. */
export function pageSections(page: Page | undefined, settings: Settings, pathname = page?.pathname || '/'): Section[] {
  return resolvePageSections(page || { pathname }, settings) as Section[];
}
