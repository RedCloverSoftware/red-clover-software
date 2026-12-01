/** Validate one canonical origin. Defaults to the business domain, never localhost in an unconfigured build. */
export function siteOrigin(value?: string | URL): string;
/** Exclude noindex/system pages and legacy redirect aliases from the sitemap. */
export function indexablePath(value: string): boolean;
