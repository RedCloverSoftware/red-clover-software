import type { NavLink } from './types';
export function safeHref(value?: string | null): string | undefined {
  if (!value || /[\\\u0000-\u0020\u007f]/.test(value) || /%0[ad]/i.test(value)) return undefined;
  if (/^\/(?!\/)/.test(value)) return value;
  if (/^mailto:[^?@]+@[^?@]+(?:\?.*)?$/i.test(value)) return value;
  try {
    const url = new URL(value);
    return url.protocol === 'https:' && !url.username && !url.password ? value : undefined;
  } catch { return undefined; }
}
export function resolveLink(link: NavLink | undefined, fallback: {href:string; label:string}) {
  const page = link?.page && typeof link.page === 'object' ? link.page : undefined;
  const originalHref = safeHref(link?.url) || safeHref(page?.pathname) || fallback.href;
  // Keep existing saved navigation working before the staging import is run.
  // Individual /blog/<slug> links redirect through migrated case study aliases.
  const href = originalHref.replace(/^\/blog\/?(?=[?#]|$)/, '/case-studies');
  const label = (link?.label || page?.title || fallback.label).replace(/field notes/gi, 'Case Studies');
  return { href, label, title: link?.title?.replace(/field notes/gi, 'Case Studies') || undefined,
    external: /^https:\/\//i.test(href) };
}

/** Pick one exact page or its nearest linked section. Case-study details live under /work. */
export function currentNavigationItem(pathname: string, hrefs: string[], site: URL) {
  const paths = hrefs.map(href => {
    const url = new URL(href, site);
    return url.origin === site.origin && !url.hash ? url.pathname.replace(/\/$/, '') || '/' : null;
  });
  const page = pathname.replace(/\/$/, '') || '/';
  const exact = paths.indexOf(page);
  if (exact >= 0) return { index: exact, value: 'page' as const };
  let parent = page.startsWith('/work/') ? '/case-studies' : page.slice(0, page.lastIndexOf('/'));
  while (parent) {
    const index = paths.indexOf(parent);
    if (index >= 0) return { index, value: 'location' as const };
    parent = parent.slice(0, parent.lastIndexOf('/'));
  }
}

/** An address used as a callout label is also useful as standalone, copyable text. */
export function emailCalloutAddress(label?: string, href?: string) {
  const address = href?.match(/^mailto:([^?]+)(?:\?|$)/i)?.[1];
  return address && label?.trim().toLowerCase() === address.toLowerCase() ? address : undefined;
}
