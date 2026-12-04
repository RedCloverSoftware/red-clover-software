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

for (const viewport of [{ width: 390, height: 844 }, { width: 320, height: 256 }]) {
  test(`the disclosure scrolls, releases keyboard focus and stays closed after resize at ${viewport.width}px`, async ({ page }) => {
    await page.setViewportSize(viewport);
    await page.goto('/work/fixture-story');
    const menu = page.locator('[data-mobile-menu]');
    const toggle = menu.locator('summary');
    const links = menu.getByRole('link');
    await toggle.press('Enter');
    await expect(menu.locator('[aria-current]')).toHaveCount(1);
    await expect(menu.getByRole('link', { name: 'Case Studies' })).toHaveAttribute('aria-current', 'location');
    for (const link of await links.all()) {
      await page.keyboard.press('Tab');
      await expect(link).toBeFocused();
    }
    await page.keyboard.press('Tab');
    const breadcrumb = page.getByRole('navigation', { name: 'Breadcrumb' }).getByRole('link', { name: 'Home' });
    await expect(breadcrumb).toBeFocused();
    await expect(menu).not.toHaveAttribute('open');
    expect(await breadcrumb.evaluate(link => {
      const { x, y, width, height } = link.getBoundingClientRect();
      return link.contains(document.elementFromPoint(x + width / 2, y + height / 2));
    })).toBe(true);
    await toggle.press('Space');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Shift+Tab');
    await expect(toggle).toBeFocused();
    await page.keyboard.press('Shift+Tab');
    await expect(page.locator('header > div > a').first()).toBeFocused();
    await expect(menu).not.toHaveAttribute('open');
    await toggle.press('Enter');
    await page.keyboard.press('Tab');
    await page.keyboard.press('Escape');
    await expect(toggle).toBeFocused();
    await expect(menu).not.toHaveAttribute('open');
    await toggle.press('Enter');
    await page.setViewportSize({ width: 1440, height: 900 });
    await expect(menu).not.toHaveAttribute('open');
    await page.setViewportSize(viewport);
    await expect(menu).not.toHaveAttribute('open');
  });
}

test('carousel arrows announce wraparound and selectors expose one distinct pressed state', async ({ page }) => {
  await page.emulateMedia({ reducedMotion: 'reduce', forcedColors: 'active' });
  await page.goto('/');
  const viewer = page.locator('red-clover-carousel');
  const status = viewer.getByRole('status');
  const selected = viewer.locator('[data-index][aria-pressed="true"]');
  const first = viewer.locator('[data-index="0"]');
  const markerWidth = () => first.evaluate(button => getComputedStyle(button, '::after').width);
  await expect(status).toBeEmpty();
  const activeWidth = await markerWidth();
  const previous = viewer.getByRole('button', { name: 'Previous screenshot' });
  await previous.press('Enter');
  await expect(previous).toBeFocused();
  await expect(selected).toHaveCount(1);
  await expect(status).toHaveText('6 of 6: Farmhouse community and home pricing');
  await expect(viewer.getByRole('figure')).toHaveCount(1);
  expect(await markerWidth()).not.toBe(activeWidth);
  const next = viewer.getByRole('button', { name: 'Next screenshot' });
  await next.press('Space');
  await expect(next).toBeFocused();
  await expect(status).toHaveText('1 of 6: Industrial real estate development');
  const second = viewer.getByRole('button', { name: 'Show Coastal gin product showcase, 2 of 6' });
  await second.press('Space');
  await expect(second).toBeFocused();
  await expect(second).toHaveAttribute('aria-pressed', 'true');
  await expect(status).toBeEmpty();
  await expect(viewer.getByRole('figure')).toHaveCount(1);
});

test('Work exposes all inherited captures with JavaScript off', async ({ browser }) => {
  const context = await browser.newContext({ javaScriptEnabled: false });
  try {
    await context.route('**/*', route => new URL(route.request().url()).origin === siteOrigin ? route.continue() : route.abort());
    const page = await context.newPage();
    await page.goto(`${siteOrigin}/work`);
    const gallery = page.getByRole('list', { name: 'Selected mobile work' });
    await expect(gallery.getByRole('img')).toHaveCount(6);
    await expect(gallery.locator('figcaption').last()).toHaveText('Farmhouse community and home pricing');
  } finally { await context.close(); }
});

test('the painted headline keeps sufficient fill contrast and the hero stays still', async ({ page }) => {
  for (const [width, reducedMotion] of [[390, 'no-preference'], [1440, 'reduce']] as const) {
    await page.setViewportSize({ width, height: 880 });
    await page.emulateMedia({ reducedMotion, forcedColors: 'none' });
    await page.goto('/');
    const hero = page.locator('[data-clover-hero]');
    await expect(hero).toHaveAttribute('data-painted');
    expect(await hero.evaluate(node => node.getAnimations({ subtree: true }).filter(animation => animation.playState === 'running').length)).toBe(0);
    const title = hero.getByRole('heading', { level: 1 });
    const ratios = await title.evaluate(node => {
      const paint = node.style.backgroundImage.match(/^url\(["']?data:image\/svg\+xml,([^"')]+)["']?\)$/);
      if (!paint) throw new Error('The heading has no rendered SVG fill');
      const svg = new DOMParser().parseFromString(decodeURIComponent(paint[1]), 'image/svg+xml');
      const luminance = (rgb: number[]) => rgb.reduce((sum, channel, index) => {
        const v = channel / 255;
        return sum + [.2126, .7152, .0722][index] * (v <= .04045 ? v / 12.92 : ((v + .055) / 1.055) ** 2.4);
      }, 0);
      const paper = getComputedStyle(node.closest('section')!).backgroundColor.match(/\d+/g)!.map(Number);
      const colors = new Set(Array.from(svg.querySelectorAll('[fill]'), shape => shape.getAttribute('fill')!));
      return [...colors].map(color => (luminance(paper) + .05) / (luminance([1,3,5].map(i => parseInt(color.slice(i, i + 2), 16))) + .05));
    });
    expect(ratios.length).toBeGreaterThan(1);
    expect(Math.min(...ratios)).toBeGreaterThanOrEqual(3);
    await page.emulateMedia({ forcedColors: 'active' });
    await expect(title).toHaveCSS('background-image', 'none');
    await expect(title).not.toHaveCSS('color', 'rgba(0, 0, 0, 0)');
  }
});

test('the direct email stays selectable and within the viewport with enlarged and spaced text', async ({ page }) => {
  await page.goto('/contact-us');
  const direct = page.locator('[data-section-type="callout"]');
  const button = direct.getByRole('link', { name: 'Email the studio' });
  const address = direct.getByText('frontdesk@fixture-portfolio-studio.example.test', { exact: true });
  await expect(button).toHaveAttribute('href', 'mailto:frontdesk@fixture-portfolio-studio.example.test');
  await page.addStyleTag({ content: 'html { font-size: 200% } * { line-height: 1.5 !important; letter-spacing: .12em !important; word-spacing: .16em !important } p { margin-bottom: 2em !important }' });
  for (const width of [320, 407, 650]) {
    await page.setViewportSize({ width, height: 600 });
    await expect(address).toBeVisible();
    expect(await address.evaluate(node => {
      const range = document.createRange();
      range.selectNodeContents(node);
      return Array.from(range.getClientRects()).every(rect => rect.left >= 0 && rect.right <= document.documentElement.clientWidth);
    })).toBe(true);
  }
});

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
  await expect(send).toBeFocused();
  await expect(page.getByLabel('Your message', { exact: true })).toHaveValue(message);
  await expect(send).toBeEnabled();
  await send.click();
  await expect(status).toHaveText('Your message was sent.');
  await expect(send).toBeFocused();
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
  await expect(page.getByRole('status')).toHaveText('Sending your message…');
  await page.keyboard.press('Tab');
  const fallback = form.getByRole('link', { name: 'Email instead' });
  await expect(fallback).toBeFocused();
  await form.evaluate(node => node.dispatchEvent(new Event('submit', { bubbles: true, cancelable: true })));
  release();
  await expect(page.getByRole('status')).toContainText('We could not confirm');
  await expect(page.getByLabel('Your message', { exact: true })).toHaveValue(message);
  await expect(form).not.toHaveAttribute('aria-busy', 'true');
  await expect(fallback).toBeFocused();
  expect(attempts).toBe(1);
});

test('a delayed success acknowledges the submitted version and keeps a newer draft and its focus', async ({ page }) => {
  let release!: () => void;
  const pending = new Promise<void>(resolve => { release = resolve; });
  let posted: string | null = null;
  await page.route(`${cmsOrigin}/api/contact`, async route => {
    posted = new URLSearchParams(route.request().postData() || '').get('message');
    await pending;
    await route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': siteOrigin },
      body: JSON.stringify({ ok: true, deliveryAccepted: true, message: 'Your message was sent.' }) });
  });
  await fillContact(page);
  await page.getByRole('button', { name: 'Send message' }).click();
  const status = page.getByRole('status');
  await expect(status).toHaveText('Sending your message…');
  expect(await status.evaluate(node => node.closest('[aria-busy="true"]') === null)).toBe(true);
  const field = page.getByLabel('Your message', { exact: true });
  const draft = message + ' I have a different launch date now.';
  await field.fill(draft);
  release();
  await expect(status).toContainText('Your message was sent.');
  await expect(status).toContainText('unsent draft');
  await expect(field).toBeFocused();
  await expect(field).toHaveValue(draft);
  await expect(page.getByLabel('Email address', { exact: true })).toHaveValue('visitor@example.test');
  expect(posted).toBe(message);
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
