import { test, expect } from '@playwright/test';

const canonicalOrigin = 'https://site.example.test';
test.beforeEach(async ({ context }) => {
  await context.route('**/*', async route => {
    const origin = new URL(route.request().url()).origin;
    if (origin === 'http://127.0.0.1:4325' || origin === 'http://127.0.0.1:4326') return route.continue();
    await route.abort('blockedbyclient');
    throw new Error(`Unexpected external browser request: ${origin}`);
  });
});

test('rendered article metadata uses one clean canonical identity and valid public structured data', async ({ page }) => {
  await page.goto('/work/fixture-story?email=synthetic%40example.test#section');
  const canonical = `${canonicalOrigin}/work/fixture-story`;
  await expect(page.locator('link[rel="canonical"]')).toHaveAttribute('href', canonical);
  await expect(page.locator('meta[property="og:url"]')).toHaveAttribute('content', canonical);
  await expect(page.locator('meta[property="og:type"]')).toHaveAttribute('content', 'article');
  await expect(page.locator('meta[property="og:image:width"]')).toHaveAttribute('content', '1200');
  await expect(page.locator('link[type="application/rss+xml"]')).toHaveAttribute('href', `${canonicalOrigin}/rss.xml`);
  const entities = (await page.locator('script[type="application/ld+json"]').allTextContents())
    .flatMap(value => { const object = JSON.parse(value); return object['@graph'] || [object]; });
  const article = entities.find(entity => entity['@type'] === 'Article');
  const organization = entities.find(entity => entity['@type'] === 'Organization');
  const webpage = entities.find(entity => entity['@type'] === 'WebPage');
  const breadcrumbs = entities.find(entity => entity['@type'] === 'BreadcrumbList');
  expect(article.mainEntityOfPage['@id']).toBe(webpage['@id']);
  expect(article.publisher['@id']).toBe(organization['@id']);
  expect(breadcrumbs.itemListElement.map((item: { item: string }) => item.item)).toEqual([`${canonicalOrigin}/`, `${canonicalOrigin}/case-studies`, canonical]);
  expect(JSON.stringify(entities)).not.toMatch(/PRIVATE_CLIENT_CANARY|PRIVATE_LOGO_CANARY|synthetic%40example\.test/);
});

test('sitemap, robots and noindex pages agree about the public URL set', async ({ page, request }) => {
  const sitemap = await request.get('/sitemap-0.xml', { maxRedirects: 0 });
  expect(sitemap.status()).toBe(200);
  const xml = await sitemap.text();
  expect(xml).toContain(`${canonicalOrigin}/privacy`);
  expect(xml).not.toMatch(/\/preview<|\/404<|\/blog(?:\/|<)|draft-canary|draft-study-canary/);
  for (const match of xml.matchAll(/<loc>([^<]+)<\/loc>/g)) {
    const location = new URL(match[1]);
    expect(location.origin).toBe(canonicalOrigin);
    expect(location.search).toBe('');
    expect(location.hash).toBe('');
    if (location.pathname !== '/') expect(location.pathname.endsWith('/')).toBe(false);
  }
  const robots = await request.get('/robots.txt', { maxRedirects: 0 });
  expect(robots.status()).toBe(200);
  expect(await robots.text()).toContain(`Sitemap: ${canonicalOrigin}/sitemap-index.xml`);
  await page.goto('/preview');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
  await expect(page.locator('link[rel="canonical"]')).toHaveCount(0);
  const missing = await request.get('/seo-nonexistent-fixture', { maxRedirects: 0 });
  expect(missing.status()).toBe(404);
});
