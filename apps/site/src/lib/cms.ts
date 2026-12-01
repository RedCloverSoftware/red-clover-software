import { safeImageUrl } from './contentUrls';
import { createCmsClient } from './cmsClient';

const endpoint = import.meta.env.CMS_URL || 'http://127.0.0.1:3000';

/** Build-time environment adapter; tests exercise the same client with loopback fixtures. */
export const { getSettings, getHeader, getFooter, getPages, getStudies, getPage, getStudy } = createCmsClient({
  endpoint,
  required: import.meta.env.CMS_REQUIRED === 'true',
  development: import.meta.env.DEV,
  defaults: {
    contactEmail: import.meta.env.PUBLIC_CONTACT_EMAIL || 'frontdesk@redcloversoftware.ca',
    location: 'South Shore, Nova Scotia',
    instagramUrl: import.meta.env.PUBLIC_INSTAGRAM_URL || undefined,
  },
});

/** Resolve safe public asset URLs without credentials; byte/type validation belongs to CMS uploads. */
export function mediaUrl(media: { url?: string | null } | null | undefined, cmsOrigin = endpoint): string | undefined {
  return safeImageUrl(media?.url, cmsOrigin);
}
