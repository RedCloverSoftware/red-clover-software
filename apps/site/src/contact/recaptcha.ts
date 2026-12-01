/** Client action is advisory; the CMS independently enforces this exact action. */
export const CONTACT_ACTION = 'contact_submit';
export interface RecaptchaEnterprise {
  ready(callback: () => void): void;
  execute(siteKey: string, options: { action: string }): Promise<string>;
}

declare global {
  interface Window { grecaptcha?: { enterprise?: RecaptchaEnterprise }; }
}

export function validSiteKey(value: unknown): value is string {
  return typeof value === 'string' && /^[A-Za-z0-9_-]{20,200}$/.test(value);
}

/** Tokens are opaque: bound their size without guessing Google's encoding. */
export function validContactToken(value: unknown): value is string {
  return typeof value === 'string' && value.length >= 20 && value.length <= 16_384 && !/[\s\p{C}]/u.test(value);
}

let loading: Promise<RecaptchaEnterprise> | undefined;
let loadedKey: string | undefined;

/** Load only Google's fixed script URL, once per document; never load in preview. */
export function loadRecaptcha(siteKey: string): Promise<RecaptchaEnterprise> {
  if (!validSiteKey(siteKey)) return Promise.reject(new Error('Verification is not configured.'));
  if (loadedKey && loadedKey !== siteKey) return Promise.reject(new Error('Conflicting verification configuration.'));
  if (loading) return loading;
  loadedKey = siteKey;
  loading = new Promise<RecaptchaEnterprise>((resolve, reject) => {
    const script = document.createElement('script');
    let finished = false;
    const fail = () => {
      if (finished) return;
      finished = true;
      clearTimeout(timer);
      script.remove();
      reject(new Error('Verification could not load.'));
    };
    const timer = setTimeout(fail, 10_000);
    script.async = true;
    script.src = `https://www.google.com/recaptcha/enterprise.js?render=${encodeURIComponent(siteKey)}`;
    script.referrerPolicy = 'strict-origin-when-cross-origin';
    script.onerror = fail;
    script.onload = () => {
      const provider = window.grecaptcha?.enterprise;
      if (!provider || typeof provider.ready !== 'function' || typeof provider.execute !== 'function') { fail(); return; }
      try {
        provider.ready(() => {
          if (finished) return;
          finished = true;
          clearTimeout(timer);
          resolve(provider);
        });
      } catch { fail(); }
    };
    document.head.append(script);
  }).catch(error => {
    loading = undefined;
    loadedKey = undefined;
    throw error;
  });
  return loading;
}

/** Execute at submission, once per attempt; never retain or retry a spent token. */
export async function requestContactToken(
  siteKey: string,
  load: (key: string) => Promise<RecaptchaEnterprise> = loadRecaptcha,
  timeoutMs = 12_000,
): Promise<string> {
  if (!validSiteKey(siteKey)) throw new Error('Verification is not configured.');
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    const token = await Promise.race([
      load(siteKey).then(provider => provider.execute(siteKey, { action: CONTACT_ACTION })),
      new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new Error('Verification timed out.')), timeoutMs); }),
    ]);
    if (!validContactToken(token)) throw new Error('Verification returned no usable token.');
    return token;
  } finally { clearTimeout(timer); }
}
