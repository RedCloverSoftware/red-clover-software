import type { Field } from 'payload';

// A selected page supplies its pathname and title. An optional label overrides
// the visible text; an optional title supplies the browser's link tooltip.
export const navigationLinkFields: Field[] = [
  { name: 'page', type: 'relationship', relationTo: 'pages', admin: { description: 'Choose an existing page, or enter a custom URL below.' } },
  { name: 'url', type: 'text', admin: { description: 'For an anchor, mailto link or external HTTPS link. Overrides the selected page.' } },
  { name: 'label', type: 'text', admin: { description: 'Optional custom link text; otherwise the selected page title is used.' } },
  { name: 'title', type: 'text', admin: { description: 'Optional HTML title tooltip. Usually leave blank.' } },
];
