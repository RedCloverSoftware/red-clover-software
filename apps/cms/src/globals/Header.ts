import type { GlobalConfig } from 'payload';
import { isAdmin } from '../access/isAdmin';
import { navigationLinkFields } from '../fields/navigation';

export const Header: GlobalConfig = {
  slug: 'header', label: 'Header',
  access: { read: () => true, update: isAdmin },
  fields: [
    { name: 'brandText', type: 'text', defaultValue: 'Red Clover Software', admin: { description: 'Accessible brand name fallback. The visual wordmark is the site-owned SVG asset.' } },
    { name: 'brandAriaLabel', type: 'text', defaultValue: 'Red Clover Software, home' },
    { name: 'navigation', type: 'array', maxRows: 8, fields: navigationLinkFields,
      admin: { description: 'The same ordered links appear in desktop and mobile navigation. Use a page or a custom URL; optional label overrides the page title.' } },
    { name: 'fastLaneLink', type: 'group', fields: navigationLinkFields },
    { name: 'contactLink', type: 'group', fields: navigationLinkFields },
    { name: 'mobileFastLaneLabel', type: 'text', defaultValue: 'Fast lane' },
    { name: 'mobileContactLabel', type: 'text', defaultValue: 'Contact' },
    { name: 'menuLabel', type: 'text', defaultValue: 'Menu' },
  ],
};
