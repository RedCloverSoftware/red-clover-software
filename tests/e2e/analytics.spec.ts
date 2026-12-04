import { test, expect, type Page } from '@playwright/test';

const canonical = 'https://site.example.test';
const local = 'http://127.0.0.1:4325';
const gtm = 'https://www.googletagmanager.com/gtm.js?id=GTM-TEST1234';
const contact = 'https://cms.example.test/api/contact';
const consentKey = 'rc-analytics-consent-v1';

async function events(page: Page) {
  return page.evaluate(() => ((window as unknown as { dataLayer?: Array<Record<string, unknown>> }).dataLayer || [])
    .filter(value => typeof value.event === 'string' && value.event.startsWith('rc_')));
}

test.beforeEach(async ({ context }) => {
  // Exercise compiled production-origin guards without any real Google service.
  // The fixture server is only HTTP; route fulfillment supplies its exact bytes
  // to the canonical HTTPS document URL used by the production runtime.
  await context.route('**/*', async route => {
    const url = new URL(route.request().url());
    if (url.origin === canonical) {
      const response = await route.fetch({ url: `${local}${url.pathname}${url.search}`, maxRedirects: 0 });
      return route.fulfill({ response });
    }
    if (route.request().url() === gtm) return route.fulfill({ status: 200, contentType: 'application/javascript', body: 'window.__fixtureGtmLoads = (window.__fixtureGtmLoads || 0) + 1;' });
    if (url.origin === 'https://www.google.com' && url.pathname === '/recaptcha/enterprise.js') return route.fulfill({ status: 200, contentType: 'application/javascript', body: 'window.grecaptcha={enterprise:{ready:function(cb){cb();},execute:function(){return Promise.resolve("fixture_valid_token_123456789");}}};' });
    await route.abort('blockedbyclient');
    throw new Error(`Unexpected analytics-fixture network request: ${url.origin}${url.pathname}`);
  });
});

test('the actual consent UI sends no analytics before choice or after refusal', async ({ page }) => {
  const googleRequests: string[] = [];
  page.on('request', request => { if (request.url().startsWith('https://www.googletagmanager.com/')) googleRequests.push(request.url()); });
  await page.goto(`${canonical}/contact-us?email=PRIVATE_CANARY#private`);
  await expect(page.getByRole('region', { name: 'Optional analytics' })).toBeVisible();
  expect(googleRequests).toEqual([]);
  expect(await events(page)).toEqual([]);
  await page.getByRole('button', { name: 'No thanks', exact: true }).click();
  await expect(page.getByRole('region', { name: 'Optional analytics' })).toBeHidden();
  await page.reload();
  await expect(page.getByRole('button', { name: 'Analytics preferences', exact: true })).toBeVisible();
  expect(googleRequests).toEqual([]);
  expect(await events(page)).toEqual([]);
  expect(await page.evaluate(key => JSON.parse(localStorage.getItem(key)!).value, consentKey)).toBe('denied');
});

test('opt-in initializes safe context once and revocation disables the configured property', async ({ page }) => {
  await page.goto(`${canonical}/contact-us?email=PRIVATE_CANARY&utm_source=PRIVATE_CAMPAIGN#private-fragment`);
  await page.getByRole('button', { name: 'Allow analytics', exact: true }).click();
  await expect.poll(() => page.evaluate(() => (window as unknown as { __fixtureGtmLoads?: number }).__fixtureGtmLoads)).toBe(1);
  const recorded = await events(page);
  expect(recorded.map(value => value.event)).toEqual(['rc_page_view']);
  expect(recorded[0].rc_page_location).toBe(`${canonical}/contact-us`);
  expect(JSON.stringify(recorded)).not.toContain('PRIVATE');
  const allData = await page.evaluate(() => JSON.stringify((window as unknown as { dataLayer?: unknown[] }).dataLayer));
  expect(allData).not.toContain('PRIVATE');
  await page.getByRole('button', { name: 'Analytics preferences', exact: true }).click();
  await page.getByRole('button', { name: 'No thanks', exact: true }).click();
  expect(await page.evaluate(() => (window as unknown as Record<string, unknown>)['ga-disable-G-TEST1234'])).toBe(true);
  await page.reload();
  expect(await events(page)).toEqual([]);
  expect(await page.evaluate(() => (window as unknown as { __fixtureGtmLoads?: number }).__fixtureGtmLoads)).toBeUndefined();
});

test('the consent prompt leaves mobile navigation visible and restores focus after a preference change', async ({ page }) => {
  await page.setViewportSize({ width: 320, height: 256 });
  await page.goto(`${canonical}/contact-us`);
  const panel = page.getByRole('region', { name: 'Optional analytics' });
  await expect(panel).toBeVisible();
  const menu = page.locator('[data-mobile-menu]');
  await menu.locator('summary').press('Enter');
  const contactLink = menu.getByRole('link').last();
  await contactLink.focus();
  expect(await contactLink.evaluate(link => {
    const r = link.getBoundingClientRect();
    return link.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2));
  })).toBe(true);
  await page.keyboard.press('Tab');
  await expect(panel.getByRole('link', { name: 'Privacy details' })).toBeFocused();
  await panel.getByRole('button', { name: 'No thanks' }).click();
  await expect(page.getByRole('main')).toBeFocused();
  const preferences = page.getByRole('button', { name: 'Analytics preferences' });
  await preferences.click();
  await page.keyboard.press('Escape');
  await expect(preferences).toBeFocused();
});

test('mailto intent and an accepted form remain distinct; generic success is not a lead', async ({ page }) => {
  let deliveryAccepted = false;
  await page.route(contact, route => route.fulfill({ status: 200, contentType: 'application/json', headers: { 'Access-Control-Allow-Origin': canonical, 'Access-Control-Allow-Methods': 'POST, OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type' }, body: JSON.stringify({ ok: true, deliveryAccepted, message: 'Your message was sent.' }) }));
  await page.goto(`${canonical}/contact-us`);
  // Keep the real form/client code, but give this HTTPS-origin fixture an HTTPS
  // mocked CMS boundary so Chromium's local-network policy is not under test.
  await page.locator('form[data-contact-form]').evaluate((form, endpoint) => { (form as HTMLFormElement).action = endpoint; }, contact);
  await page.getByRole('button', { name: 'Allow analytics', exact: true }).click();
  await expect.poll(async () => (await events(page)).length).toBe(1);
  // Keep the real trusted click and site listener; suppress only the OS mail handler.
  await page.evaluate(() => document.addEventListener('click', event => {
    if (event.target instanceof Element && event.target.closest('a[href^="mailto:"]')) event.preventDefault();
  }));
  const email = page.locator('footer a[href^="mailto:"]').first();
  await email.click();
  await email.click();
  let recorded = await events(page);
  expect(recorded.filter(value => value.event === 'rc_contact_email_click')).toHaveLength(1);
  expect(recorded.find(value => value.event === 'rc_contact_email_click')?.rc_contact_placement).toBe('footer');
  expect(recorded.filter(value => value.event === 'rc_generate_lead')).toHaveLength(0);
  const fill = async () => {
    await page.getByLabel('Your name', { exact: true }).fill('Fixture Visitor');
    await page.getByLabel('Email address', { exact: true }).fill('PRIVATE_CANARY@example.test');
    await page.getByLabel('Your message', { exact: true }).fill('PRIVATE_CANARY Please help us make our website easier to use.');
  };
  await fill();
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  await expect(page.getByRole('status')).toHaveText('Your message was sent.');
  expect((await events(page)).filter(value => value.event === 'rc_generate_lead')).toHaveLength(0);
  deliveryAccepted = true;
  await fill();
  await page.getByRole('button', { name: 'Send message', exact: true }).click();
  await expect(page.getByLabel('Your message', { exact: true })).toHaveValue('');
  await expect.poll(async () => (await events(page)).filter(value => value.event === 'rc_generate_lead').length).toBe(1);
  // Duplicate callbacks must not count another lead after an accepted send.
  await page.locator('form[data-contact-form]').evaluate(form => form.dispatchEvent(new CustomEvent('rc:contact-success', { bubbles: true })));
  recorded = await events(page);
  expect(recorded.filter(value => value.event === 'rc_generate_lead')).toHaveLength(1);
  const lead = recorded.find(value => value.event === 'rc_generate_lead');
  expect(lead?.rc_contact_method).toBe('form');
  expect(lead?.rc_contact_placement).toBe('contact_form');
  expect(JSON.stringify(recorded)).not.toContain('mailto:');
  expect(JSON.stringify(recorded)).not.toContain('PRIVATE_CANARY');
});
