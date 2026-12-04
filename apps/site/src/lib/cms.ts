import { createCmsClient } from './cmsClient';
export { mediaUrl } from './contentUrls';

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
