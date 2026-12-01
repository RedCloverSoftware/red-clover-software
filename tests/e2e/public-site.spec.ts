import { test, expect, type Page } from '@playwright/test';

const siteOrigin = 'http://127.0.0.1:4325';
const cmsOrigin = 'http://127.0.0.1:4326';
const message = 'Please help us improve our public website and make it easier to use.';

test.beforeEach(async ({ context }) => {
  // A fixture/environment regression must never send a real enquiry or contact AWS.
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === siteOrigin || url.origin === cmsOrigin) return route.continue();
    await route.abort('blockedbyclient');
    throw new Error(`Unexpected external browser request: ${url.origin}${url.pathname}`);
  });
  // Test the actual loader/execution flow without contacting Google or creating
  // assessments. This narrow route is registered last so it wins over the deny rule.
  await context.route('https://www.google.com/recaptcha/enterprise.js?render=*', route => route.fulfill({
    contentType: 'application/javascript',
    body: 'window.grecaptcha={enterprise:{ready:function(cb){cb();},execute:(function(){var n=0;return function(){return Promise.resolve("fixture_fresh_token_"+(++n)+"_123456789");};})()}};',
  }));
});

async function fillContact(page: Page) {
  await page.goto('/contact-us');
  await expect(page.locator('form[data-contact-form]')).toHaveAttribute('data-contact-ready', 'true');
  await page.getByLabel('Your name', { exact: true }).fill('Fixture Visitor');
  await page.getByLabel('Email address', { exact: true }).fill('visitor@example.test');
  await page.getByLabel('Your message', { exact: true }).fill(message);
}

test('failed delivery preserves the enquiry and a successful retry clears it with accessible feedback', async ({ page, context }) => {
  await context.addCookies([{ name: 'fixture-admin-cookie', value: 'must-not-send', domain: '127.0.0.1', path: '/api/contact', httpOnly: true, sameSite: 'Lax' }]);
  let attempts = 0;
  await page.route(`${cmsOrigin}/api/contact`, async route => {
    attempts++;
    const request = route.request();
    const body = new URLSearchParams(request.postData() || '');
    expect(request.method()).toBe('POST');
    expect(body.get('message')).toBe(message);
    expect(body.get('source')).toBe('/contact-us');
    expect(body.get('recaptchaToken')).toBe(`fixture_fresh_token_${attempts}_123456789`);
    expect((await request.allHeaders()).cookie).toBeUndefined();
    await route.fulfill({ status: attempts === 1 ? 503 : 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': siteOrigin }, body: JSON.stringify({ ok: attempts > 1, deliveryAccepted: attempts > 1, message: attempts === 1 ? 'Delivery unavailable. Try later.' : 'Your message was sent.' }) });
  });
  await fillContact(page);
  const send = page.getByRole('button', { name: 'Send message' });
  const status = page.getByRole('status');
  await send.click();
  await expect(status).toHaveText('Delivery unavailable. Try later.');
  await expect(status).toBeFocused();
  await expect(page.getByLabel('Your message', { exact: true })).toHaveValue(message);
  await expect(send).toBeEnabled();
  await send.click();
  await expect(status).toHaveText('Your message was sent.');
  await expect(status).toBeFocused();
  await expect(page.getByLabel('Your message', { exact: true })).toHaveValue('');
  expect(attempts).toBe(2);
});

test('an uncertain network failure never clears the message and duplicate submits stay locked', async ({ page }) => {
  let attempts = 0;
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  await page.route(`${cmsOrigin}/api/contact`, async route => { attempts++; await pending; await route.abort('failed'); });
  await fillContact(page);
  const form = page.locator('form[data-contact-form]');
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(form).toHaveAttribute('aria-busy', 'true');
  await expect(page.getByRole('button', { name: 'Send message' })).toBeDisabled();
  await form.evaluate(node => node.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  release();
  await expect(page.getByRole('status')).toContainText('We could not confirm');
  await expect(page.getByLabel('Your message', { exact: true })).toHaveValue(message);
  await expect(form).not.toHaveAttribute('aria-busy', 'true');
  expect(attempts).toBe(1);
});

test('a malformed successful response preserves the enquiry and cannot count as a conversion', async ({ page }) => {
  await page.route(`${cmsOrigin}/api/contact`, route => route.fulfill({
    status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': siteOrigin },
    body: JSON.stringify({ ok: true }),
  }));
  await fillContact(page);
  await page.evaluate(() => {
    document.addEventListener('rc:contact-success', () => { document.body.dataset.unexpectedConversion = 'true'; });
  });
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('status')).toContainText('We could not confirm');
  await expect(page.getByLabel('Your message', { exact: true })).toHaveValue(message);
  await expect(page.getByLabel('Your message', { exact: true })).toBeEditable();
  await expect(page.getByRole('button', { name: 'Send message' })).toBeEnabled();
  await expect(page.locator('body')).not.toHaveAttribute('data-unexpected-conversion');
});

test('editor iframe prevents accidental contact submissions', async ({ page }) => {
  let sent = false;
  await page.route(`${cmsOrigin}/api/contact`, async route => { sent = true; await route.abort(); });
  await page.goto('/');
  await page.evaluate(() => { const frame = document.createElement('iframe'); frame.title = 'Editor fixture'; frame.src = '/contact-us?livePreview=1'; document.body.append(frame); });
  const frame = page.frameLocator('iframe[title="Editor fixture"]');
  await expect(frame.getByRole('button', { name: 'Send message' })).toBeDisabled();
  await expect(frame.getByRole('status')).toContainText('Editor preview only');
  await frame.locator('form').evaluate(node => node.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  expect(sent).toBe(false);
});

test('failed bot verification preserves the message and never submits to the CMS', async ({ page }) => {
  let posts = 0;
  await page.route(`${cmsOrigin}/api/contact`, async route => { posts++; await route.abort(); });
  await page.route('https://www.google.com/recaptcha/enterprise.js?render=*', route => route.fulfill({
    contentType: 'application/javascript',
    body: 'window.grecaptcha={enterprise:{ready:function(cb){cb();},execute:function(){return Promise.reject(new Error("verification unavailable"));}}};',
  }));
  await fillContact(page);
  await page.getByRole('button', { name: 'Send message' }).click();
  await expect(page.getByRole('status')).toContainText('We could not verify');
  await expect(page.getByLabel('Your message', { exact: true })).toHaveValue(message);
  await expect(page.getByRole('button', { name: 'Send message' })).toBeEnabled();
  expect(posts).toBe(0);
});

test('static output respects authored emptiness, withheld identities, and legacy redirects', async ({ page, request }) => {
  await page.goto('/empty-authored');
  await expect(page.getByRole('heading', { level: 1 })).toHaveText('Empty authored page');
  await expect(page.locator('[data-preview-sections] > *')).toHaveCount(0);
  await expect(page.locator('body')).not.toContainText('DELETED_LEGACY_CANARY');
  await page.goto('/blog/old-fixture-story');
  await expect(page).toHaveURL(`${siteOrigin}/work/fixture-story`);
  await expect(page.getByRole('heading', { level: 1 })).toContainText('A published fixture story');
  const html = await page.content();
  expect(html).not.toContain('PRIVATE_CLIENT_CANARY');
  expect(html).not.toContain('PRIVATE_LOGO_CANARY');
  expect(html).not.toContain('private-client.invalid');
  expect((await request.get('/draft-canary', { maxRedirects: 0 })).status()).toBe(404);
  expect((await request.get('/work/draft-study-canary', { maxRedirects: 0 })).status()).toBe(404);
  const feedResponse = await request.get('/rss.xml', { maxRedirects: 0 });
  expect(feedResponse.status()).toBe(200);
  const feed = await feedResponse.text();
  expect(feed).toContain('/work/fixture-story');
  expect(feed).not.toContain('DRAFT_STUDY_CANARY');
});

test('draft preview is excluded from indexing and the public sitemap', async ({ page, request }) => {
  await page.goto('/preview');
  await expect(page.locator('meta[name="robots"]')).toHaveAttribute('content', 'noindex, nofollow');
  const sitemapResponse = await request.get('/sitemap-0.xml', { maxRedirects: 0 });
  expect(sitemapResponse.status()).toBe(200);
  const sitemap = await sitemapResponse.text();
  expect(sitemap).toContain('https://site.example.test/work/fixture-story');
  expect(sitemap).not.toMatch(/\/preview<|\/blog(?:\/|<)|draft-canary|draft-study-canary/);
});

test('public CMS images load without an administrator cookie', async ({ page, context }) => {
  await context.addCookies([{ name: 'fixture-admin-cookie', value: 'must-not-send', domain: '127.0.0.1', path: '/api/media', httpOnly: true, sameSite: 'Lax' }]);
  const imageRequest = page.waitForRequest(`${cmsOrigin}/api/media/file/fixture.png`);
  await page.goto('/empty-authored');
  expect((await (await imageRequest).allHeaders()).cookie).toBeUndefined();
  const image = page.getByAltText('Synthetic fixture image');
  await expect(image).toHaveAttribute('crossorigin', 'anonymous');
  await expect.poll(() => image.evaluate(node => (node as HTMLImageElement).naturalWidth)).toBeGreaterThan(0);
});
