import type { GlobalConfig } from 'payload';
import { isAdmin } from '../access/isAdmin';
import { navigationLinkFields } from '../fields/navigation';

export const Footer: GlobalConfig = {
  slug: 'footer', label: 'Footer',
  access: { read: () => true, update: isAdmin },
  fields: [
    { name: 'signoff', type: 'text', defaultValue: 'Bring the hard one.' },
    { name: 'invitation', type: 'textarea', defaultValue: "The first brainstorm is free. Send a few lines and we'll find a time." },
    { name: 'emailButtonLabel', type: 'text', defaultValue: 'Email the studio' },
    { name: 'brandText', type: 'text', defaultValue: 'Red Clover', admin: { description: 'Accessible brand name fallback. The visual wordmark is the site-owned SVG asset.' } },
    { name: 'brandAriaLabel', type: 'text', defaultValue: 'Red Clover Software, home' },
    { name: 'columns', type: 'array', maxRows: 4, fields: [
      { name: 'heading', type: 'text', required: true },
      { name: 'links', type: 'array', fields: navigationLinkFields },
      { name: 'body', type: 'textarea', admin: { description: 'Optional text after the links; use {{location}} to display Site settings location.' } },
      { name: 'showSocialLinks', type: 'checkbox', defaultValue: false },
    ] },
    { name: 'copyrightName', type: 'text', defaultValue: 'Red Clover Software' },
    { name: 'closingLine', type: 'text', defaultValue: 'Built in Nova Scotia.' },
    { name: 'bottomLink', type: 'group', fields: navigationLinkFields },
    { name: 'linkedinLabel', type: 'text', defaultValue: 'LinkedIn' },
    { name: 'instagramLabel', type: 'text', defaultValue: 'Instagram' },
  ],
};
