import { CONSENT_KEY, CONSENT_LIFETIME_MS, STUDY_ASSIST_KEY, EventLedger, ReadingProgress, analyticsRecord, canonicalAnalyticsURL, mayCollect, pageType, savedConsentState, savedStudyAssist, serializeConsent, serializeStudyAssist, validAnalyticsIDs } from './analytics';
import type { AnalyticsEvent, Consent, Placement } from './analytics';

interface AnalyticsWindow extends Window {
  dataLayer?: unknown[];
  gtag?: (...args: unknown[]) => void;
}

/** Consent UI and the sole GTM bootstrap. Called once by the site-wide component. */
export function startAnalytics(root: HTMLElement, win: Window = window, doc: Document = document): void {
  if (root.dataset.ready === 'true') return;
  root.dataset.ready = 'true';
  const container = root.dataset.gtm || '';
  const measurement = root.dataset.ga4 || '';
  const canonicalURL = canonicalAnalyticsURL(root.dataset.pathname || '', root.dataset.origin || '');
  if (!canonicalURL || !validAnalyticsIDs(container, measurement)) return;
  const privacy = (win.navigator as Navigator & { globalPrivacyControl?: boolean }).globalPrivacyControl === true || win.navigator.doNotTrack === '1';
  const eligible = mayCollect({ actualURL: win.location.href, canonicalURL, noindex: root.dataset.noindex === 'true', framed: win.parent !== win, browserPrivacy: false });
  if (!eligible) return;

  const analyticsWindow = win as AnalyticsWindow;
  const disabledKey = `ga-disable-${measurement}`;
  const globals = win as unknown as Record<string, unknown>;
  globals[disabledKey] = true;
  const panel = root.querySelector<HTMLElement>('[data-consent-panel]')!;
  const reopen = doc.querySelector<HTMLButtonElement>('[data-consent-reopen]')!;
  const accept = root.querySelector<HTMLButtonElement>('[data-consent-accept]')!;
  const decline = root.querySelector<HTMLButtonElement>('[data-consent-decline]')!;
  const explanation = root.querySelector<HTMLElement>('[data-consent-state]')!;
  const context = { canonicalURL, referrer: doc.referrer };
  const ledger = new EventLedger();
  const reading = new ReadingProgress();
  let granted = false;
  let loaded = false;
  let previousFocus: HTMLElement | null = null;
  let activity = -Infinity;
  let interval: ReturnType<typeof setInterval> | undefined;
  let consentExpiresAt = 0;
  let choicePersisted = false;
  let expiryTimer: number | undefined;

  const readChoice = () => { try { return savedConsentState(win.localStorage.getItem(CONSENT_KEY)); } catch { return undefined; } };
  const remember = (value: Consent) => {
    const now = Date.now();
    consentExpiresAt = now + CONSENT_LIFETIME_MS;
    choicePersisted = false;
    try { win.localStorage.setItem(CONSENT_KEY, serializeConsent(value, now)); choicePersisted = true; } catch { /* Consent remains valid for this page only. */ }
  };
  const readAssist = () => { try { return savedStudyAssist(win.sessionStorage.getItem(STUDY_ASSIST_KEY)); } catch { return ''; } };
  const rememberStudy = () => { const value = serializeStudyAssist(new URL(canonicalURL).pathname); if (value) try { win.sessionStorage.setItem(STUDY_ASSIST_KEY, value); } catch { /* Attribution remains unknown if storage is blocked. */ } };
  const push = (...args: unknown[]) => {
    analyticsWindow.dataLayer ||= [];
    // The gtag protocol uses an Arguments object, not a plain Array.
    function command() { analyticsWindow.dataLayer!.push(arguments); }
    command.apply(null, args as []);
  };
  const consentState = (analytics: Consent) => ({ analytics_storage: analytics, ad_storage: 'denied', ad_user_data: 'denied', ad_personalization: 'denied', functionality_storage: 'denied', personalization_storage: 'denied', security_storage: 'granted' });
  const currentConsent = () => {
    if (!granted) return false;
    // A frozen page can miss another tab's storage event. Recheck persisted
    // permission before resuming or collecting, without discarding page-only grants.
    const saved = choicePersisted ? readChoice() : undefined;
    if (choicePersisted && saved?.value !== 'granted') { stop(); show(); return false; }
    if (saved) consentExpiresAt = Math.min(consentExpiresAt, saved.expiresAt);
    if (Date.now() < consentExpiresAt) return true;
    stop();
    show();
    return false;
  };
  const scheduleExpiry = () => {
    if (expiryTimer !== undefined) win.clearTimeout(expiryTimer);
    // Browser timers overflow above ~24.8 days; revisit long-lived grants safely.
    expiryTimer = win.setTimeout(() => {
      expiryTimer = undefined;
      if (currentConsent()) scheduleExpiry();
    }, Math.max(1, Math.min(consentExpiresAt - Date.now(), 2_147_483_647)));
  };
  const track = (event: AnalyticsEvent, placement?: Placement) => {
    if (!loaded || !currentConsent() || !ledger.take(event, true)) return false;
    analyticsWindow.dataLayer!.push(analyticsRecord(event, context, placement, readAssist()));
    return true;
  };
  const start = () => {
    if (!currentConsent() || privacy || doc.visibilityState !== 'visible') return;
    scheduleExpiry();
    globals[disabledKey] = false;
    if (!loaded) {
      analyticsWindow.dataLayer ||= [];
      analyticsWindow.gtag = push;
      push('consent', 'default', consentState('denied'));
      push('set', { send_page_view: false, allow_google_signals: false, allow_ad_personalization_signals: false, ads_data_redaction: true, cookie_expires: 15_552_000, cookie_update: false,
        page_location: canonicalURL, page_referrer: analyticsRecord('page_view', context).rc_page_referrer, page_title: pageType(new URL(canonicalURL).pathname) });
      push('consent', 'update', consentState('granted'));
      const firstView = analyticsRecord('page_view', context);
      const { event: _event, ...pageContext } = firstView;
      // Context precedes initialization; the page event follows it so the
      // Google configuration tag is ready before the event tag fires.
      analyticsWindow.dataLayer.push({ ...pageContext, rc_measurement_id: measurement });
      analyticsWindow.dataLayer.push({ 'gtm.start': Date.now(), event: 'gtm.js' });
      const script = doc.createElement('script');
      script.async = true;
      script.src = `https://www.googletagmanager.com/gtm.js?id=${container}`;
      script.referrerPolicy = 'strict-origin';
      script.dataset.rcAnalytics = 'gtm';
      // No retries/proxy fallback: blocked analytics must not interfere with the website.
      doc.head.append(script);
      loaded = true;
      if (ledger.take('page_view', true)) analyticsWindow.dataLayer.push(firstView);
    } else push('consent', 'update', consentState('granted'));
    if (!interval && pageType(new URL(canonicalURL).pathname) === 'case_study') {
      interval = setInterval(() => {
        const main = doc.querySelector('main');
        if (!main) return;
        const rect = main.getBoundingClientRect();
        const depth = rect.height > 0 ? (win.innerHeight - rect.top) / rect.height : 0;
        const now = win.performance.now();
        const active = granted && doc.visibilityState === 'visible' && doc.hasFocus() && now - activity < 60_000;
        if (reading.sample(now, active, depth) && track('case_study_read')) rememberStudy();
      }, 1000);
    }
  };
  const clearCookies = () => {
    const names = doc.cookie.split(';').map(value => value.trim().split('=')[0]).filter(name => /^(_ga(?:_|$)|_gid$|_gat(?:_|$)|_gac_)/.test(name));
    const host = win.location.hostname;
    const parts = host.split('.');
    const domains = ['', ...parts.map((_, index) => '.' + parts.slice(index).join('.')).filter(domain => domain.split('.').length > 2)];
    for (const name of names) for (const domain of domains) doc.cookie = `${name}=; Max-Age=0; Path=/; SameSite=Lax; Secure${domain ? `; Domain=${domain}` : ''}`;
  };
  const stop = () => {
    granted = false;
    globals[disabledKey] = true;
    if (loaded) push('consent', 'update', consentState('denied'));
    if (interval) clearInterval(interval);
    interval = undefined;
    if (expiryTimer !== undefined) win.clearTimeout(expiryTimer);
    expiryTimer = undefined;
    reading.reset();
    activity = -Infinity;
    try { win.sessionStorage.removeItem(STUDY_ASSIST_KEY); } catch { /* Optional storage. */ }
    clearCookies();
  };
  const show = (focus = false) => {
    previousFocus = focus ? reopen : doc.activeElement instanceof HTMLElement && doc.activeElement !== doc.body ? doc.activeElement : null;
    panel.hidden = false;
    reopen.setAttribute('aria-expanded', 'true');
    explanation.textContent = privacy ? 'Your browser privacy preference keeps optional analytics off.' : granted ? 'Optional analytics are currently on. You can turn them off at any time.' : 'Optional analytics are currently off.';
    accept.disabled = privacy;
    if (focus) (privacy ? decline : accept).focus();
  };
  const hide = () => {
    const hadFocus = panel.contains(doc.activeElement);
    panel.hidden = true;
    reopen.setAttribute('aria-expanded', 'false');
    if (hadFocus) {
      const target = previousFocus?.isConnected && !panel.contains(previousFocus) ? previousFocus : doc.querySelector<HTMLElement>('main');
      (target || reopen).focus();
    }
  };
  const choose = (value: Consent) => {
    const choice = privacy ? 'denied' : value;
    remember(choice);
    if (choice === 'granted') { granted = true; start(); }
    else stop();
    hide();
  };
  accept.addEventListener('click', () => choose('granted'));
  decline.addEventListener('click', () => choose('denied'));
  reopen.addEventListener('click', () => show(true));
  panel.addEventListener('keydown', event => { if (event.key === 'Escape') { event.preventDefault(); hide(); } });
  doc.addEventListener('visibilitychange', () => { reading.sample(win.performance.now(), false, 0); if (doc.visibilityState === 'visible') start(); });
  win.addEventListener('blur', () => reading.sample(win.performance.now(), false, 0));
  for (const name of ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll']) doc.addEventListener(name, event => { if (event.isTrusted && granted) activity = win.performance.now(); }, { passive: true });
  const placement = (element: Element): Placement => element.closest('form[data-contact-form]') ? 'contact_form' : element.closest('header') ? 'header' : element.closest('footer') ? 'footer' : 'content';
  doc.addEventListener('click', event => {
    if (!event.isTrusted || !(event.target instanceof Element)) return;
    const link = event.target.closest<HTMLAnchorElement>('a[href]');
    if (link?.getAttribute('href')?.trim().toLowerCase().startsWith('mailto:')) track('contact_email_click', placement(link));
  });
  doc.addEventListener('input', event => {
    if (!event.isTrusted || !(event.target instanceof Element)) return;
    const field = event.target.closest('input:not([type="hidden"]):not([name="website"]), textarea');
    if (field?.closest('form[data-contact-form]')) track('contact_start', 'contact_form');
  });
  // This signal is sent by ContactForm only after the server acknowledges SES
  // acceptance. There is deliberately no detail/payload/field scraping here.
  doc.addEventListener('rc:contact-success', event => {
    if (event.target instanceof HTMLFormElement && event.target.matches('[data-contact-form]')) track('generate_lead', 'contact_form');
  });
  win.addEventListener('storage', event => {
    if (event.key !== CONSENT_KEY && event.key !== null) return;
    const saved = readChoice();
    if (saved?.value === 'granted' && !privacy) { consentExpiresAt = saved.expiresAt; choicePersisted = true; granted = true; start(); }
    else { stop(); show(); }
  });
  win.addEventListener('pagehide', () => { globals[disabledKey] = true; if (interval) clearInterval(interval); interval = undefined; if (expiryTimer !== undefined) win.clearTimeout(expiryTimer); expiryTimer = undefined; reading.reset(); });
  win.addEventListener('pageshow', () => { if (granted) start(); });
  reopen.hidden = false;
  const saved = readChoice();
  if (saved?.value === 'granted' && !privacy) { consentExpiresAt = saved.expiresAt; choicePersisted = true; granted = true; start(); }
  else { stop(); if (!saved && !privacy) show(); }
}
