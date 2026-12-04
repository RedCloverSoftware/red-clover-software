import assert from 'node:assert/strict';
import test, { type TestContext } from 'node:test';
import { CONSENT_KEY, CONSENT_LIFETIME_MS, EventLedger, ReadingProgress, analyticsRecord, analyticsReferrer, canonicalAnalyticsURL, mayCollect, pageType, savedConsent, savedStudyAssist, serializeConsent, serializeStudyAssist, validAnalyticsIDs } from '../../apps/site/src/lib/analytics.ts';
import { startAnalytics } from '../../apps/site/src/lib/analyticsClient.ts';

test('analytics accepts only paired public IDs and clean authored canonical URLs', () => {
  assert.equal(validAnalyticsIDs('GTM-ABC1234', 'G-ABC12345'), true);
  for (const pair of [['GTM-ABC1234', ''], ['https://tracker.test', 'G-ABC12345'], ['GTM-ABC1234?x=y', 'G-ABC12345']]) assert.equal(validAnalyticsIDs(pair[0], pair[1]), false);
  assert.equal(canonicalAnalyticsURL('/work/example', 'https://redcloversoftware.ca'), 'https://redcloversoftware.ca/work/example');
  for (const path of ['/work/a?email=private', '/work/a#private', '//other.test', '/private@example.test', '/a%20b', '/preview?x']) assert.equal(canonicalAnalyticsURL(path, 'https://redcloversoftware.ca'), undefined);
  assert.equal(canonicalAnalyticsURL('/contact-us', 'http://127.0.0.1:4321'), undefined);
  assert.equal(canonicalAnalyticsURL('/contact-us', 'https://user:password@example.test'), undefined);
});

test('origin checks keep preview, staging, iframe and privacy-signaled visits out of production analytics', () => {
  const valid = { actualURL: 'https://redcloversoftware.ca/contact-us?email=private#private', canonicalURL: 'https://redcloversoftware.ca/contact-us', noindex: false, framed: false, browserPrivacy: false };
  assert.equal(mayCollect(valid), true);
  for (const changed of [{ actualURL: 'https://staging.example/contact-us' }, { actualURL: 'https://redcloversoftware.ca/contact-us?livePreview=1' }, { actualURL: 'https://redcloversoftware.ca/unrelated' }, { noindex: true }, { framed: true }, { browserPrivacy: true }]) assert.equal(mayCollect({ ...valid, ...changed }), false);
  assert.equal(mayCollect({ ...valid, actualURL: 'http://127.0.0.1:4321/contact-us' }), false);
});

test('event payloads contain only explicit coarse context and reset optional fields', () => {
  const context = { canonicalURL: 'https://redcloversoftware.ca/work/example', referrer: 'https://search.example/private/path?email=private@example.test#secret' };
  const lead = analyticsRecord('generate_lead', context, 'contact_form');
  assert.equal(lead.rc_page_location, context.canonicalURL);
  assert.equal(lead.rc_page_referrer, 'https://search.example/');
  assert.equal(lead.rc_page_type, 'case_study');
  assert.equal(lead.rc_page_title, 'case_study');
  assert.equal(lead.rc_content_id, '/work/example');
  assert.equal(lead.rc_contact_method, 'form');
  assert.equal(lead.rc_contact_placement, 'contact_form');
  assert.equal(JSON.stringify(lead).includes('private'), false);
  const view = analyticsRecord('page_view', context);
  assert.equal(view.rc_contact_method, '');
  assert.equal(view.rc_contact_placement, '');
  assert.equal(analyticsRecord('contact_email_click', context, 'footer').rc_contact_method, 'email');
  assert.equal(analyticsRecord('generate_lead', context, 'raw field text' as never).rc_contact_placement, '');
  assert.throws(() => analyticsRecord('purchase' as never, context));
  assert.throws(() => analyticsRecord('page_view', { ...context, canonicalURL: context.canonicalURL + '?email=secret' }));
  assert.equal(analyticsReferrer('javascript:alert(1)'), '');
  assert.equal(pageType('/services/rescue'), 'service');
  assert.equal(pageType('/case-studies'), 'index');
});

test('expired, malformed or old consent never silently grants analytics', () => {
  const now = Date.parse('2026-11-12T12:00:00Z');
  assert.equal(savedConsent(serializeConsent('granted', now), now), 'granted');
  assert.equal(savedConsent(serializeConsent('denied', now), now), 'denied');
  assert.equal(savedConsent(serializeConsent('granted', now), now + CONSENT_LIFETIME_MS), undefined);
  for (const value of [null, '', 'true', 'not-json', '{"version":1,"value":"granted"}', JSON.stringify({ version: 0, value: 'granted', expiresAt: now + 1000 }), JSON.stringify({ version: 1, value: 'granted', expiresAt: now + CONSENT_LIFETIME_MS * 5 })]) assert.equal(savedConsent(value, now), undefined);
});

test('conversion intent is deduplicated per page without replaying denied events', () => {
  const ledger = new EventLedger();
  assert.equal(ledger.take('contact_start', false), false);
  assert.equal(ledger.take('contact_start', true), true);
  assert.equal(ledger.take('contact_start', true), false);
  assert.equal(ledger.take('contact_email_click', true), true);
  assert.equal(ledger.take('generate_lead', true), true);
  assert.equal(ledger.take('generate_lead', true), false);
});

test('case-study assistance contains only a recent public permalink and clears on unrelated events', () => {
  const now = Date.parse('2026-11-12T12:00:00Z');
  const stored = serializeStudyAssist('/work/example', now)!;
  assert.equal(savedStudyAssist(stored, now + 1_799_000), '/work/example');
  assert.equal(savedStudyAssist(stored, now + 1_801_000), '');
  assert.equal(savedStudyAssist(stored, now - 1), '');
  assert.equal(serializeStudyAssist('/work/name@example.test', now), undefined);
  assert.equal(serializeStudyAssist('/work/' + 'x'.repeat(100), now), undefined);
  assert.equal(savedStudyAssist('{"version":1,"pathname":"/work/example","at":"today"}', now), '');
  const context = { canonicalURL: 'https://redcloversoftware.ca/contact-us', referrer: '' };
  assert.equal(analyticsRecord('generate_lead', context, 'contact_form', '/work/example').rc_assisting_case_study, '/work/example');
  assert.equal(analyticsRecord('page_view', context, undefined, '/work/example').rc_assisting_case_study, '');
  assert.equal(analyticsRecord('generate_lead', context, 'contact_form', 'private@example.test').rc_assisting_case_study, '');
});

test('qualified reading requires active time and article depth, not a background tab or delayed timer', () => {
  const progress = new ReadingProgress();
  for (let n = 0; n <= 60; n++) assert.equal(progress.sample(n * 1000, false, 1), false);
  for (let n = 61; n <= 90; n++) assert.equal(progress.sample(n * 1000, true, 0.5), false);
  assert.equal(progress.sample(91_000, true, 0.8), true);
  progress.reset();
  assert.equal(progress.sample(0, true, 1), false);
  assert.equal(progress.sample(300_000, true, 1), false, 'A throttled timer must not count five minutes of reading.');
  progress.reset();
  for (let n = 0; n < 30; n++) assert.equal(progress.sample(n * 1000, true, 1), false);
  assert.equal(progress.sample(30_000, true, 1), true);
});

function browserFixture(t: TestContext, saved?: 'granted' | 'denied', options: { expiresAt?: number; storageBlocked?: boolean } = {}) {
  type Listener = (event: Record<string, unknown>) => void;
  class FakeElement {
    dataset: Record<string, string> = {};
    hidden = true;
    disabled = false;
    textContent = '';
    listeners = new Map<string, Listener>();
    attributes = new Map<string, string>();
    addEventListener(type: string, listener: Listener) { this.listeners.set(type, listener); }
    setAttribute(name: string, value: string) { this.attributes.set(name, value); }
    contains(value: unknown) { return value === this; }
    focus() { document.activeElement = this; }
    matches(value: string) { return value === '[data-contact-form]'; }
  }
  class FakeForm extends FakeElement {}
  for (const [name, value] of [['HTMLElement', FakeElement], ['Element', FakeElement], ['HTMLFormElement', FakeForm]] as const) {
    const previous = Object.getOwnPropertyDescriptor(globalThis, name);
    Object.defineProperty(globalThis, name, { configurable: true, value });
    t.after(() => previous ? Object.defineProperty(globalThis, name, previous) : Reflect.deleteProperty(globalThis, name));
  }
  const root = new FakeElement();
  root.dataset = { gtm: 'GTM-ABC1234', ga4: 'G-ABC12345', pathname: '/contact-us', origin: 'https://redcloversoftware.ca', noindex: 'false' };
  const elements = Object.fromEntries(['panel', 'reopen', 'accept', 'decline', 'state'].map(name => [`[data-consent-${name}]`, new FakeElement()]));
  Object.assign(root, { querySelector: (selector: string) => elements[selector] });
  const storage = new Map<string, string>();
  if (saved) storage.set(CONSENT_KEY, serializeConsent(saved, options.expiresAt === undefined ? Date.now() : options.expiresAt - CONSENT_LIFETIME_MS));
  const requests: Array<Record<string, unknown>> = [];
  const timers = new Map<number, { callback: () => void; delay: number }>();
  let nextTimer = 1;
  const document = { activeElement: null as FakeElement | null, visibilityState: 'visible', referrer: 'https://search.example/?q=private', cookie: '', head: { append: (element: Record<string, unknown>) => requests.push(element) }, createElement: () => ({ dataset: {} }), listeners: new Map<string, Listener>(), addEventListener(type: string, listener: Listener) { this.listeners.set(type, listener); }, querySelector: (selector: string) => elements[selector] || null };
  const window = { location: { href: 'https://redcloversoftware.ca/contact-us?email=secret', hostname: 'redcloversoftware.ca' }, navigator: { doNotTrack: '0' }, parent: null as unknown, performance: { now: () => 0 }, localStorage: { getItem: (key: string) => { if (options.storageBlocked) throw new Error('Storage unavailable'); return storage.get(key) || null; }, setItem: (key: string, value: string) => { if (options.storageBlocked) throw new Error('Storage unavailable'); storage.set(key, value); } }, listeners: new Map<string, Listener>(), addEventListener(type: string, listener: Listener) { this.listeners.set(type, listener); }, setTimeout(callback: () => void, delay: number) { const id = nextTimer++; timers.set(id, { callback, delay }); return id; }, clearTimeout(id: number) { timers.delete(id); }, dataLayer: [] as unknown[], 'ga-disable-G-ABC12345': false };
  window.parent = window;
  startAnalytics(root as unknown as HTMLElement, window as unknown as Window, document as unknown as Document);
  return { root, elements, window, document, requests, storage, timers, form: new FakeForm() };
}

test('consent bootstrap sends nothing before opt-in and loads exactly one configured container after it', t => {
  const browser = browserFixture(t);
  assert.equal(browser.requests.length, 0);
  assert.equal(browser.window.dataLayer.length, 0);
  assert.equal(browser.window['ga-disable-G-ABC12345'], true);
  assert.equal(browser.elements['[data-consent-panel]'].hidden, false);
  browser.elements['[data-consent-accept]'].listeners.get('click')!({});
  assert.equal(browser.requests.length, 1);
  assert.equal(browser.requests[0].src, 'https://www.googletagmanager.com/gtm.js?id=GTM-ABC1234');
  const events = browser.window.dataLayer.filter((value): value is Record<string, unknown> => !!value && typeof value === 'object' && 'event' in value).map(value => value.event);
  assert.deepEqual(events, ['gtm.js', 'rc_page_view']);
  assert.equal((browser.window.dataLayer.find(value => (value as Record<string, unknown>).rc_measurement_id) as Record<string, unknown>).rc_measurement_id, 'G-ABC12345');
  const settings = browser.window.dataLayer.find(value => (value as IArguments)[0] === 'set') as IArguments;
  assert.equal(settings[1].page_location, 'https://redcloversoftware.ca/contact-us');
  assert.equal(settings[1].page_referrer, 'https://search.example/');
  assert.equal(settings[1].send_page_view, false);
  browser.elements['[data-consent-accept]'].listeners.get('click')!({});
  assert.equal(browser.requests.length, 1);
  assert.equal(browser.window.dataLayer.filter(value => (value as Record<string, unknown>).event === 'rc_page_view').length, 1);
});

test('refusal and revocation block conversion events and a bare submit is not a lead', t => {
  const browser = browserFixture(t, 'denied');
  assert.equal(browser.requests.length, 0);
  browser.document.listeners.get('rc:contact-success')!({ target: browser.form });
  assert.equal(browser.window.dataLayer.length, 0);
  browser.elements['[data-consent-accept]'].listeners.get('click')!({});
  assert.equal(browser.window.dataLayer.some(value => (value as Record<string, unknown>).event === 'rc_generate_lead'), false);
  browser.document.listeners.get('rc:contact-success')!({ target: browser.form });
  browser.document.listeners.get('rc:contact-success')!({ target: browser.form });
  assert.equal(browser.window.dataLayer.filter(value => (value as Record<string, unknown>).event === 'rc_generate_lead').length, 1);
  browser.elements['[data-consent-decline]'].listeners.get('click')!({});
  assert.equal(browser.window['ga-disable-G-ABC12345'], true);
  assert.equal(savedConsent(browser.storage.get(CONSENT_KEY)!), 'denied');
});

test('consent expiry stops live, resumed and sleeping tabs before another conversion', t => {
  let now = Date.parse('2026-11-12T12:00:00Z');
  t.mock.method(Date, 'now', () => now);
  for (const trigger of ['timer', 'pageshow', 'conversion'] as const) {
    const browser = browserFixture(t, 'granted', { expiresAt: now + 10 });
    assert.equal(browser.requests.length, 1);
    assert.equal(browser.window['ga-disable-G-ABC12345'], false);
    assert.equal([...browser.timers.values()][0].delay, 10);
    if (trigger === 'pageshow') browser.window.listeners.get('pagehide')!({});
    now += 11;
    if (trigger === 'timer') [...browser.timers.values()][0].callback();
    if (trigger === 'pageshow') browser.window.listeners.get('pageshow')!({});
    browser.document.listeners.get('rc:contact-success')!({ target: browser.form });
    assert.equal(browser.window.dataLayer.some(value => (value as Record<string, unknown>).event === 'rc_generate_lead'), false, trigger);
    assert.equal(browser.window['ga-disable-G-ABC12345'], true, trigger);
    assert.equal(browser.elements['[data-consent-panel]'].hidden, false, trigger);
  }
});

test('explicit page-only consent works when storage is blocked but still expires', t => {
  let now = Date.parse('2026-11-12T12:00:00Z');
  t.mock.method(Date, 'now', () => now);
  const browser = browserFixture(t, undefined, { storageBlocked: true });
  browser.elements['[data-consent-accept]'].listeners.get('click')!({});
  assert.equal(browser.requests.length, 1);
  assert.equal([...browser.timers.values()][0].delay, 2_147_483_647, 'Long consent lifetimes cannot overflow a browser timer.');
  browser.window.listeners.get('pagehide')!({});
  assert.equal(browser.window['ga-disable-G-ABC12345'], true);
  browser.window.listeners.get('pageshow')!({});
  assert.equal(browser.window['ga-disable-G-ABC12345'], false, 'Page-only consent survives a restored tab while still current.');
  browser.document.listeners.get('rc:contact-success')!({ target: browser.form });
  assert.equal(browser.window.dataLayer.filter(value => (value as Record<string, unknown>).event === 'rc_generate_lead').length, 1);
  now += CONSENT_LIFETIME_MS;
  [...browser.timers.values()][0].callback();
  assert.equal(browser.window['ga-disable-G-ABC12345'], true);
  assert.equal(browser.elements['[data-consent-panel]'].hidden, false);
});

test('a frozen tab cannot resume permission revoked elsewhere while its storage listener slept', t => {
  const browser = browserFixture(t, 'granted');
  browser.window.listeners.get('pagehide')!({});
  assert.equal(browser.window['ga-disable-G-ABC12345'], true);
  browser.storage.set(CONSENT_KEY, serializeConsent('denied'));
  // Deliberately do not emit a storage event; restoration must inspect permission.
  browser.window.listeners.get('pageshow')!({});
  browser.document.listeners.get('rc:contact-success')!({ target: browser.form });
  assert.equal(browser.window['ga-disable-G-ABC12345'], true);
  assert.equal(browser.window.dataLayer.some(value => (value as Record<string, unknown>).event === 'rc_generate_lead'), false);
  assert.equal(browser.elements['[data-consent-panel]'].hidden, false);
});
