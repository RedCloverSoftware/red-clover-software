// Shared by build-time rendering and the editor iframe. CMS text must not
// introduce script URLs, scheme-relative hosts, credentials or mixed content.
const unsafe = /[\\\u0000-\u0020\u007f-\u009f]/;
const loopback = (host: string) => host === 'localhost' || host === '127.0.0.1' || host === '[::1]';

// The public site and its editor iframe must load public CMS rasters without
// Payload/ALB cookies. Otherwise an expired admin session can turn an image
// request into a Cognito login redirect. Leave unrelated image hosts alone.
export function publicMediaCrossOrigin(value: unknown, cmsOrigin?: string): 'anonymous' | undefined {
  if (typeof value !== 'string' || !value) return undefined;
  try {
    const cms = new URL(cmsOrigin || import.meta.env.PUBLIC_CMS_URL || import.meta.env.CMS_URL || 'http://127.0.0.1:3000');
    const image = new URL(value, cms);
    const sameCMS = image.origin === cms.origin || (image.protocol === 'http:' && cms.protocol === 'http:' && loopback(image.hostname) && loopback(cms.hostname) && image.port === cms.port);
    if (sameCMS && image.pathname.startsWith('/api/media/file/')) return 'anonymous';
  } catch { /* Invalid values are rejected by the image URL sanitizer. */ }
  return undefined;
}

export function setPublicImageSource(image: HTMLImageElement, source: string, cmsOrigin?: string) {
  const mode = publicMediaCrossOrigin(source, cmsOrigin);
  if (mode) image.crossOrigin = mode;
  else image.removeAttribute('crossorigin');
  image.src = source;
}

export function safeImageUrl(value: unknown, base?: string): string | undefined {
  if (typeof value !== 'string' || !value || unsafe.test(value) || value.startsWith('//')) return undefined;
  if (value.startsWith('/') && !base) return value;
  try {
    const url = new URL(value, base);
    if (url.username || url.password) return undefined;
    if (url.protocol === 'https:') return url.toString();
    // Local authoring remains usable; production never emits HTTP assets.
    if (url.protocol === 'http:' && loopback(url.hostname) && base) {
      const origin = new URL(base);
      if (origin.protocol === 'http:' && loopback(origin.hostname)) return url.toString();
    }
  } catch { /* Malformed/incomplete editor value. */ }
  return undefined;
}

/** Resolve public upload URLs for both the static renderer and editor preview. */
export function mediaUrl(media: { url?: string | null } | null | undefined, cmsOrigin = import.meta.env?.CMS_URL || 'http://127.0.0.1:3000') {
  return safeImageUrl(media?.url, cmsOrigin);
}

export function safeMarkdownUrl(value: string): string | undefined {
  if (!value || unsafe.test(value) || value.startsWith('//') || /%0[ad]/i.test(value)) return undefined;
  if (value.startsWith('/') || value.startsWith('#')) return value;
  try {
    const url = new URL(value);
    if (url.username || url.password) return undefined;
    if (['https:', 'mailto:', 'tel:'].includes(url.protocol)) return value;
  } catch { /* Do not interpret arbitrary text as a URL. */ }
  return undefined;
}
