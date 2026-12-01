import { safeImageUrl } from './contentUrls';
import { siteOrigin } from './siteOrigin.mjs';
import type { CaseStudy } from './types';

const bundledShares = new Set(['og-default.png', 'og-home.png', 'og-about.png', 'og-work.png', 'og-services.png', 'og-contact.png', 'og-small-business.png', 'og-blog.png']);
type Parent = { href: string; label: string };

/** Match the CDN's canonical page URL without copying request query strings or fragments. */
export function canonicalPageUrl(pathname: string, base: string | URL): string {
  const origin = siteOrigin(base);
  if (!pathname.startsWith('/') || pathname.startsWith('//') || /[\\\u0000-\u0020]/.test(pathname)) throw new Error('Expected an absolute site pathname for SEO.');
  const url = new URL(pathname, origin);
  if (url.origin !== new URL(origin).origin) throw new Error('SEO paths cannot change origin.');
  url.search = '';
  url.hash = '';
  url.pathname = url.pathname.replace(/\/index\.html$/, '/').replace(/\/+$/, '') || '/';
  return url.toString();
}

/** Return a genuine, timezone-qualified CMS timestamp; never use build time as freshness. */
export function publicDate(value?: string, now = Date.now()): string | undefined {
  const parts = value?.match(/^(\d{4})-(\d{2})-(\d{2})T(\d{2}):(\d{2}):(\d{2})(?:\.\d+)?(?:Z|[+-]\d{2}:\d{2})$/);
  if (!parts) return undefined;
  const [year, month, day, hour, minute, second] = parts.slice(1).map(Number);
  const leapYear = year % 4 === 0 && (year % 100 !== 0 || year % 400 === 0);
  const monthDays = [31, leapYear ? 29 : 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
  // Date.parse normalizes some impossible calendar dates, such as February 30.
  if (month < 1 || month > 12 || day < 1 || day > monthDays[month - 1] || hour > 23 || minute > 59 || second > 59) return undefined;
  const time = Date.parse(value!);
  return Number.isFinite(time) && time <= now + 5 * 60_000 ? new Date(time).toISOString() : undefined;
}

/** An edit predating publication cannot be an article's public modification date. */
export function articleDates(publishedAt?: string, updatedAt?: string, now = Date.now()) {
  const published = publicDate(publishedAt, now);
  const updated = publicDate(updatedAt, now);
  return { published, modified: updated && (!published || updated >= published) ? updated : undefined };
}

export function shareImageDetails(image: string | undefined, base: string | URL, alt?: string, width?: number, height?: number) {
  const origin = siteOrigin(base);
  const url = safeImageUrl(image, origin) || new URL('/og-default.png', origin).toString();
  const parsed = new URL(url);
  const bundled = parsed.origin === new URL(origin).origin && bundledShares.has(parsed.pathname.slice(1));
  const knownSize = Number.isSafeInteger(width) && Number.isSafeInteger(height) && width! > 0 && height! > 0 && width! <= 20_000 && height! <= 20_000;
  return { url, alt: alt?.trim() || (bundled ? 'Red Clover Software' : undefined),
    width: bundled ? 1200 : knownSize ? width : undefined,
    height: bundled ? 630 : knownSize ? height : undefined };
}

/** Escape the HTML parser boundary; JSON quoting alone cannot contain a closing script tag. */
export function jsonLd(value: unknown): string {
  return JSON.stringify(value).replace(/[<>&\u2028\u2029]/g, character => ({ '<': '\\u003c', '>': '\\u003e', '&': '\\u0026', '\u2028': '\\u2028', '\u2029': '\\u2029' })[character]!);
}

export function siteSchema({ base, pathname, title, description, contactEmail }: { base: string | URL; pathname: string; title: string; description: string; contactEmail: string }) {
  const origin = siteOrigin(base);
  const canonical = canonicalPageUrl(pathname, origin);
  const organization = `${origin}#organization`;
  return { '@context': 'https://schema.org', '@graph': [
    { '@type': 'Organization', '@id': organization, name: 'Red Clover Software', url: origin, email: contactEmail,
      logo: { '@type': 'ImageObject', url: new URL('/favicon.svg', origin).toString(), width: 600, height: 600 },
      address: { '@type': 'PostalAddress', addressRegion: 'Nova Scotia', addressCountry: 'CA' } },
    { '@type': 'WebSite', '@id': `${origin}#website`, url: origin, name: 'Red Clover Software', inLanguage: 'en-CA', publisher: { '@id': organization } },
    { '@type': pathname === '/contact-us' ? 'ContactPage' : pathname === '/about-us' ? 'AboutPage' : pathname === '/case-studies' ? 'CollectionPage' : 'WebPage',
      '@id': `${canonical}#webpage`, url: canonical, name: title, description, inLanguage: 'en-CA', isPartOf: { '@id': `${origin}#website` }, about: { '@id': organization } },
  ] };
}

/** Keep structured breadcrumbs identical to the visible PageHead navigation. */
export function breadcrumbSchema(pathname: string, label: string, base: string | URL, parent?: Parent) {
  const canonical = canonicalPageUrl(pathname, base);
  const items = [{ name: 'Home', item: canonicalPageUrl('/', base) }];
  if (parent) items.push({ name: parent.label, item: canonicalPageUrl(parent.href, base) });
  items.push({ name: label, item: canonical });
  return { '@context': 'https://schema.org', '@type': 'BreadcrumbList', '@id': `${canonical}#breadcrumb`,
    itemListElement: items.map((item, index) => ({ '@type': 'ListItem', position: index + 1, ...item })) };
}

/** Only public editorial fields enter the article graph; client identities are deliberately absent. */
export function articleSchema(study: CaseStudy, base: string | URL, image?: string) {
  const origin = siteOrigin(base);
  const canonical = canonicalPageUrl(`/work/${study.slug}`, origin);
  const dates = articleDates(study.publishedAt, study.updatedAt);
  return { '@context': 'https://schema.org', '@type': 'Article', '@id': `${canonical}#article`,
    headline: study.title, description: study.summary, url: canonical, inLanguage: 'en-CA',
    mainEntityOfPage: { '@id': `${canonical}#webpage` },
    author: study.authorName ? { '@type': 'Person', name: study.authorName } : { '@id': `${origin}#organization` },
    publisher: { '@id': `${origin}#organization` },
    ...(image ? { image: [shareImageDetails(image, origin).url] } : {}),
    ...(dates.published ? { datePublished: dates.published } : {}),
    ...(dates.modified ? { dateModified: dates.modified } : {}),
  };
}
