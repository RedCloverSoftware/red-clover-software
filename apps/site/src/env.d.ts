/// <reference types="astro/client" />

interface ImportMetaEnv {
  /** Build-time Payload origin. Defaults to local CMS; contains no credentials. */
  readonly CMS_URL?: string;
  /** Set to "true" for publication: any CMS failure aborts instead of using local copy. */
  readonly CMS_REQUIRED?: string;
  /** Browser-visible CMS origin for contact, media and preview; never a private API URL. */
  readonly PUBLIC_CMS_URL?: string;
  /** Canonical public site origin used for metadata and feeds at build time. */
  readonly PUBLIC_SITE_URL?: string;
  /** Publicly displayed address, not the private contact recipient configuration. */
  readonly PUBLIC_CONTACT_EMAIL?: string;
  /** Optional public social profile fallback. */
  readonly PUBLIC_INSTAGRAM_URL?: string;
  /** Public Google score-based site key. Private API keys belong only in the CMS. */
  readonly PUBLIC_RECAPTCHA_SITE_KEY?: string;
  /** Optional GTM container ID; loaded only on the canonical site after analytics consent. */
  readonly PUBLIC_GTM_ID?: string;
  /** Matching GA4 measurement ID for consent revocation; GTM is the only tag loader. */
  readonly PUBLIC_GA4_MEASUREMENT_ID?: string;
}

interface ImportMeta {
  readonly env: ImportMetaEnv;
}
