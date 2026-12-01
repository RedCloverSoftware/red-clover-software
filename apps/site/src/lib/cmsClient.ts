import type { CaseStudy, FooterContent, HeaderContent, Page, Settings } from './types';
import { pagePathError, studySlugError } from '../../../../packages/content/routes.mjs';

export interface CmsClientOptions {
  endpoint: string;
  /** Production publication must abort on unavailable or malformed CMS data. */
  required: boolean;
  /** Development deliberately bypasses the build-scoped cache. */
  development?: boolean;
  defaults: Settings;
}

/**
 * Anonymous public content reader. One instance belongs to one Astro build.
 * It never uses administrator credentials or reads private Contact Settings.
 * Keep the environment adapter in cms.ts; this boundary is also exercised over HTTP.
 */
export function createCmsClient({ endpoint, required, development = false, defaults }: CmsClientOptions) {
  const cache = new Map<string, Promise<unknown>>();
  function once<T>(key: string, loader: () => Promise<T>): Promise<T> {
    // In the local dev server, a refresh should show freshly published CMS edits.
    if (development) return loader();
    if (!cache.has(key)) cache.set(key, loader());
    return cache.get(key) as Promise<T>;
  }

  async function request<T>(pathname: string, params: Record<string, string> = {}): Promise<T> {
    const url = new URL(pathname, endpoint);
    for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
    const response = await fetch(url, { headers: { Accept: 'application/json' }, cache: 'no-store', signal: AbortSignal.timeout(8000) });
    if (!response.ok) throw new Error(`CMS ${response.status} at ${url.pathname}`);
    return response.json() as Promise<T>;
  }

  async function optional<T>(label: string, loader: () => Promise<T>, fallback: T): Promise<T> {
    try { return await loader(); }
    catch (error) {
      if (required) throw error;
      console.warn(`CMS unavailable for ${label}; using local content.`, error instanceof Error ? error.message : error);
      return fallback;
    }
  }

  type List<T> = { docs: T[]; hasNextPage: boolean; nextPage: number | null };
  async function all<T>(collection: string, statusField = 'status', sort = '-publishedAt,-id'): Promise<T[]> {
    const docs: T[] = [];
    let page = 1;
    for (;;) {
      const data = await request<List<T>>(`/api/${collection}`, {
        limit: '100', page: String(page), depth: '2', sort,
        [`where[${statusField}][equals]`]: 'published',
      });
      if (!Array.isArray(data.docs)) throw new Error(`CMS returned no document list for ${collection}`);
      if (typeof data.hasNextPage !== 'boolean') throw new Error(`CMS returned invalid pagination for ${collection}`);
      docs.push(...data.docs);
      if (!data.hasNextPage) return docs;
      if (!Number.isSafeInteger(data.nextPage) || data.nextPage === null || data.nextPage <= page) throw new Error(`CMS returned invalid pagination for ${collection}`);
      page = data.nextPage;
    }
  }

  const getSettings = () => once('settings', () => optional('settings', async () => {
    const result = await request<Settings>('/api/globals/site-settings');
    return { ...defaults, ...result, contactEmail: result.contactEmail || defaults.contactEmail, location: result.location || defaults.location };
  }, defaults));
  const getHeader = () => once('header', () => optional('header', () => request<HeaderContent>('/api/globals/header', {depth:'1'}), {}));
  const getFooter = () => once('footer', () => optional('footer', () => request<FooterContent>('/api/globals/footer', {depth:'1'}), {}));
  // Pages use Payload drafts (_status). Case Studies deliberately keep
  // their existing status field so upgrading never changes publication state.
  const getPages = () => once('pages', () => optional('pages', async () => {
    const pages = await all<Page>('pages', '_status', 'pathname,id');
    for (const page of pages) {
      const error = pagePathError(page.pathname);
      if (error) throw new Error(`A published Page has an invalid pathname: ${error}`);
    }
    return pages;
  }, []));
  const getStudies = () => once('studies', () => optional('case studies', async () => {
    const studies = await all<CaseStudy>('case-studies');
    for (const study of studies) {
      const error = studySlugError(study.slug) || (study.legacyPostSlug ? studySlugError(study.legacyPostSlug) : undefined);
      if (error) throw new Error(`A published Case Study has an invalid slug: ${error}`);
    }
    return studies;
  }, []));
  async function getPage(pathname: string) {
    const page = (await getPages()).find((p) => p.pathname === pathname);
    if (required && !page && (pathname === '/' || pathname === '/contact-us')) {
      throw new Error('Publish the CMS Page at ' + pathname + ' before releasing the site.');
    }
    return page;
  }
  async function getStudy(slug: string) { return (await getStudies()).find((p) => p.slug === slug); }
  return { getSettings, getHeader, getFooter, getPages, getStudies, getPage, getStudy };
}
