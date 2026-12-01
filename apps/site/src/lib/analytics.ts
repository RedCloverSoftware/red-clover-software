/** Small, explicit analytics contract. No field accepts form values or link text. */
export type AnalyticsEvent = 'page_view' | 'case_study_read' | 'contact_start' | 'generate_lead' | 'contact_email_click';
export type PageType = 'home' | 'service' | 'case_study' | 'index' | 'contact' | 'other';
export type Placement = 'header' | 'footer' | 'contact_form' | 'content';
export type Consent = 'granted' | 'denied';
export const CONSENT_KEY = 'rc-analytics-consent-v1';
export const CONSENT_LIFETIME_MS = 180 * 24 * 60 * 60 * 1000;
export const STUDY_ASSIST_KEY = 'rc-case-study-assist-v1';
const ASSIST_LIFETIME_MS = 30 * 60 * 1000;
export const analyticsEvents = new Set<AnalyticsEvent>(['page_view', 'case_study_read', 'contact_start', 'generate_lead', 'contact_email_click']);

export function validAnalyticsIDs(container: string, measurement: string): boolean {
  return /^GTM-[A-Z0-9]{4,20}$/.test(container) && /^G-[A-Z0-9]{4,20}$/.test(measurement);
}

/** Public authored paths only; never derive this from the visitor's URL query or fragment. */
export function canonicalAnalyticsURL(pathname: string, origin: string): string | undefined {
  if (!/^\/(?:[a-z0-9]+(?:-[a-z0-9]+)*(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)*)?$/.test(pathname) || pathname.length > 240) return undefined;
  try {
    const base = new URL(origin);
    if (base.protocol !== 'https:' || base.username || base.password || base.search || base.hash || base.pathname !== '/') return undefined;
    return new URL(pathname, base).href;
  } catch { return undefined; }
}

export function pageType(pathname: string): PageType {
  if (pathname === '/') return 'home';
  if (pathname === '/contact-us') return 'contact';
  if (/^\/work\/[^/]+$/.test(pathname)) return 'case_study';
  if (/^\/services\/[^/]+$/.test(pathname) || pathname === '/small-business') return 'service';
  if (['/work', '/case-studies', '/services'].includes(pathname)) return 'index';
  return 'other';
}

/** Referrer origin preserves coarse acquisition source without external paths/search terms. */
export function analyticsReferrer(value: string): string {
  try {
    const url = new URL(value);
    return ['https:', 'http:'].includes(url.protocol) && !url.username && !url.password ? url.origin + '/' : '';
  } catch { return ''; }
}

export function savedConsentState(value: string | null, now = Date.now()): { value: Consent; expiresAt: number } | undefined {
  try {
    const parsed = JSON.parse(value || 'null');
    return parsed?.version === 1 && ['granted', 'denied'].includes(parsed.value) &&
      Number.isSafeInteger(parsed.expiresAt) && parsed.expiresAt > now && parsed.expiresAt <= now + CONSENT_LIFETIME_MS + 300_000
      ? { value: parsed.value, expiresAt: parsed.expiresAt } : undefined;
  } catch { return undefined; }
}

export function savedConsent(value: string | null, now = Date.now()): Consent | undefined {
  return savedConsentState(value, now)?.value;
}

export function serializeConsent(value: Consent, now = Date.now()): string {
  return JSON.stringify({ version: 1, value, expiresAt: now + CONSENT_LIFETIME_MS });
}

const validStudyPath = (value: unknown): value is string => typeof value === 'string' && value.length <= 100 && /^\/work\/[a-z0-9]+(?:-[a-z0-9]+)*$/.test(value);

/** The last qualified public case study in this tab; never a visitor identifier. */
export function serializeStudyAssist(pathname: string, now = Date.now()): string | undefined {
  return validStudyPath(pathname) ? JSON.stringify({ version: 1, pathname, at: now }) : undefined;
}

export function savedStudyAssist(value: string | null, now = Date.now()): string {
  try {
    const parsed = JSON.parse(value || 'null');
    return parsed?.version === 1 && validStudyPath(parsed.pathname) && Number.isSafeInteger(parsed.at) && parsed.at <= now && now - parsed.at <= ASSIST_LIFETIME_MS ? parsed.pathname : '';
  } catch { return ''; }
}

/** Fail closed for previews, iframe embeds, local builds and mismatched deployment origins. */
export function mayCollect(input: { actualURL: string; canonicalURL: string; noindex: boolean; framed: boolean; browserPrivacy: boolean }): boolean {
  if (input.noindex || input.framed || input.browserPrivacy) return false;
  try {
    const actual = new URL(input.actualURL);
    const canonical = new URL(input.canonicalURL);
    return actual.protocol === 'https:' && actual.origin === canonical.origin &&
      actual.pathname === canonical.pathname && !actual.searchParams.has('livePreview') &&
      !['localhost', '127.0.0.1', '[::1]'].includes(actual.hostname) &&
      !/^\/(?:preview|admin|api|404)(?:\/|$)/.test(actual.pathname);
  } catch { return false; }
}

export interface AnalyticsContext { canonicalURL: string; referrer: string; }

/** Every event resets optional fields so GTM's persistent data model cannot leak earlier context. */
export function analyticsRecord(event: AnalyticsEvent, context: AnalyticsContext, placement?: Placement, assistingStudy?: string) {
  if (!analyticsEvents.has(event)) throw new Error('Unknown analytics event.');
  const url = new URL(context.canonicalURL);
  if (canonicalAnalyticsURL(url.pathname, url.origin) !== context.canonicalURL) throw new Error('Analytics needs a clean canonical URL.');
  const type = pageType(url.pathname);
  const allowedPlacement = ['header', 'footer', 'contact_form', 'content'].includes(placement || '') ? placement! : '';
  return {
    event: `rc_${event}`,
    rc_event_name: event,
    rc_page_location: context.canonicalURL,
    rc_page_referrer: analyticsReferrer(context.referrer),
    // Stable generic titles avoid reading arbitrary DOM text into Analytics.
    rc_page_title: type,
    rc_page_type: type,
    rc_content_id: url.pathname.length <= 100 ? url.pathname : '',
    rc_contact_method: event === 'generate_lead' || event === 'contact_start' ? 'form' : event === 'contact_email_click' ? 'email' : '',
    rc_contact_placement: allowedPlacement,
    rc_assisting_case_study: ['generate_lead', 'contact_email_click'].includes(event) && validStudyPath(assistingStudy) ? assistingStudy : '',
  };
}

/** Conversion intent/read/start events count once per page, not once per repeated click. */
export class EventLedger {
  private sent = new Set<AnalyticsEvent>();
  take(event: AnalyticsEvent, consent: boolean): boolean {
    if (!consent || this.sent.has(event)) return false;
    this.sent.add(event);
    return true;
  }
}

/** Qualify a case-study read only after 30 focused, recently active seconds and 75% depth. */
export class ReadingProgress {
  private elapsed = 0;
  private previous: number | undefined;
  private previousActive = false;
  private depth = 0;
  reset() { this.elapsed = 0; this.previous = undefined; this.previousActive = false; this.depth = 0; }
  sample(now: number, active: boolean, depth: number): boolean {
    if (this.previous !== undefined && this.previousActive && active) this.elapsed += Math.max(0, Math.min(2000, now - this.previous));
    this.previous = now;
    this.previousActive = active;
    if (active && Number.isFinite(depth)) this.depth = Math.max(this.depth, Math.max(0, Math.min(1, depth)));
    return this.elapsed >= 30_000 && this.depth >= 0.75;
  }
}
