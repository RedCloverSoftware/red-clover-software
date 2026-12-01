import type { GlobalConfig } from 'payload';
import { isAdmin } from '../access/isAdmin';

export const SiteSettings: GlobalConfig = {
  slug: 'site-settings',
  access: { read: () => true, update: isAdmin },
  fields: [
    { name: 'contactEmail', type: 'email', defaultValue: 'frontdesk@redcloversoftware.ca', admin: { description: 'Public email used in links and structured data. Form forwarding is configured separately in the private Contact Settings global.' } },
    { name: 'location', type: 'text', defaultValue: 'South Shore, Nova Scotia' },
    { name: 'instagramUrl', type: 'text', admin: { description: 'Public studio profile, optional.' } },
    { name: 'linkedinUrl', type: 'text' },
    { name: 'bookingStatus', type: 'text', admin: { description: 'Only publish a current, truthful status; leave blank otherwise.' } },
    { name: 'process', type: 'array', admin: { hidden: true, description: 'Legacy fallback retained for the staging import. Edit each page’s Steps section after importing.' }, fields: [
      { name: 'title', type: 'text', required: true }, { name: 'description', type: 'textarea', required: true },
    ] },
    { name: 'serviceProcess', type: 'group', admin: { hidden: true }, fields: [
      { name: 'eyebrow', type: 'text' }, { name: 'heading', type: 'text' }, { name: 'lede', type: 'textarea' },
    ] },
    { name: 'notFound', type: 'group', label: 'Default 404 page', admin: { description: 'Used when there is no published Page at /404. Create that Page to use ordered sections instead.' }, fields: [
      { name: 'eyebrow', type: 'text' }, { name: 'heading', type: 'text' }, { name: 'lede', type: 'textarea' },
      { name: 'items', type: 'array', maxRows: 5, fields: [{ name: 'title', type: 'text', required: true }, { name: 'href', type: 'text', required: true }] },
    ] },
    { name: 'articleAside', type: 'group', label: 'Legacy article sidebars', admin: { hidden: true, description: 'Retained for the staging import. Edit the callout sections on individual case studies after importing.' }, fields: [
      { name: 'blogEyebrow', type: 'text' }, { name: 'blogBody', type: 'textarea' },
      { name: 'blogEmailLabel', type: 'text' }, { name: 'blogIndexLabel', type: 'text' },
      { name: 'studyContactLabel', type: 'text' },
    ] },
    { name: 'fieldNotes', label: 'Studio photos', type: 'array', maxRows: 4, admin: { description: 'Photos used by Studio Photos sections. This is separate from the Case Studies collection. Leave empty to show no photos. Upload images and paste original post URLs; no third-party embed script.' }, fields: [
      { name: 'photo', type: 'upload', relationTo: 'media', required: true },
      { name: 'caption', type: 'text', required: true },
      { name: 'postUrl', type: 'text', required: true },
    ] },
  ],
};
