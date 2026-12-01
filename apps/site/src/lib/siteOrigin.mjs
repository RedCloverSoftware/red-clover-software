/** Canonical origin only: never let a path, credentials or query enter every SEO URL. */
export function siteOrigin(value = 'https://redcloversoftware.ca') {
  const url = new URL(value);
  const local = ['localhost', '127.0.0.1', '[::1]'].includes(url.hostname);
  if (url.username || url.password || url.pathname !== '/' || url.search || url.hash ||
      (url.protocol !== 'https:' && !(url.protocol === 'http:' && local))) {
    throw new Error('PUBLIC_SITE_URL must be an HTTPS origin, or an HTTP loopback origin for local development.');
  }
  return `${url.origin}/`;
}

/** Sitemap entries describe public canonical pages, never previews, errors or old aliases. */
export function indexablePath(value) {
  const pathname = new URL(value, 'https://site.invalid').pathname.replace(/\/+$/, '') || '/';
  return !['/404', '/500', '/preview', '/blog'].includes(pathname) && !pathname.startsWith('/blog/');
}
