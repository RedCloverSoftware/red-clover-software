import type { Block, Field } from 'payload';
import { portfolioGallery } from './pageModules';

const common: Field[] = [
  { name: 'eyebrow', type: 'text', admin: { description: 'Optional screen reader context inside the heading.' } },
  { name: 'heading', type: 'text' },
  { name: 'intro', type: 'textarea', label: 'Introduction' },
  { name: 'body', type: 'textarea', admin: { description: 'Markdown; sanitized by the frontend.' } },
  { name: 'label', type: 'text', label: 'Action label' },
  { name: 'href', type: 'text', label: 'Action URL', admin: { description: 'Internal path, HTTPS URL, or mailto: address. {{email}} inserts the public contact address.' } },
  { name: 'anchor', type: 'text', admin: { description: 'Optional unique page fragment, e.g. agencies. Use letters, digits and hyphens.' }, validate: (value: unknown) => !value || (typeof value === 'string' && /^[a-zA-Z][a-zA-Z0-9_-]*$/.test(value)) || 'Use a letter followed by letters, digits, underscores or hyphens.' },
  { name: 'theme', type: 'select', options: [{ label: 'Paper', value: 'paper' }, { label: 'Ink', value: 'ink' }], defaultValue: 'paper' },
];
const itemFields: Field[] = [
  { name: 'title', type: 'text' }, { name: 'description', type: 'textarea' },
  { name: 'label', type: 'text' }, { name: 'href', type: 'text' },
];
const items: Field = { name: 'items', type: 'array', fields: itemFields };
const gallery: Field = { ...portfolioGallery, name: 'gallery', label: 'Gallery', admin: { description: 'Select the shipped images, uploaded images, a screenshot sheet, or the first Home gallery.' },
  fields: portfolioGallery.type === 'group' ? portfolioGallery.fields.map(field => 'name' in field && field.name === 'mode' ? {
    ...field, defaultValue: 'site', options: [{ label: 'Six shipped site screenshots', value: 'site' }, { label: 'Separate uploaded images', value: 'images' }, { label: 'One uploaded screenshot sheet', value: 'sheet' }, { label: 'Inherit the first Home gallery', value: 'inherit' }],
    admin: { description: 'Inherit uses the first non-inheriting Gallery section on Home. Choose another mode when building Home’s own gallery.' },
  } : field) : [],
} as Field;
const basic = (slug: string, singular: string, extra: Field[] = []): Block => ({ slug, labels: { singular, plural: singular }, fields: [...common, ...extra] });
const listing: Field[] = [
  { name: 'limit', type: 'number', min: 0, max: 1000, defaultValue: 0, admin: { description: '0 shows all published entries. Otherwise show this many, newest first.' } },
  { name: 'emptyHeading', type: 'text' }, { name: 'emptyBody', type: 'textarea' },
  { name: 'actionLabel', type: 'text', admin: { description: 'Optional link label on each card.' } },
];

export const sectionsBlocks: Block[] = [
  basic('prose', 'Text'),
  basic('features', 'Feature cards', [items, { name: 'variant', type: 'select', options: ['default', 'feature'], defaultValue: 'default' }]),
  basic('steps', 'Process steps', [items]),
  basic('stats', 'Statistics', [items]),
  basic('faq', 'Frequently asked questions', [{ name: 'items', type: 'array', fields: [{ name: 'question', type: 'text', required: true }, { name: 'answer', type: 'textarea', required: true }] }]),
  basic('callout', 'Invitation / callout'),
  basic('gallery', 'Work gallery', [gallery,
    { name: 'inheritHomeGallery', type: 'checkbox', admin: { hidden: true } },
    { name: 'showTeasers', type: 'checkbox', defaultValue: false },
    { name: 'aside', type: 'group', label: 'Gallery sidebar', fields: [
      { name: 'eyebrow', type: 'text' }, { name: 'heading', type: 'text' }, { name: 'lede', type: 'textarea' }, { name: 'body', type: 'textarea' }, { name: 'label', type: 'text' }, { name: 'href', type: 'text' },
    ] },
  ]),
  basic('serviceCards', 'Service cards', [
    { name: 'serviceMode', type: 'select', options: [{ label: 'All published service pages', value: 'all' }, { label: 'Selected service paths', value: 'selected' }], defaultValue: 'all' },
    { name: 'servicePaths', type: 'array', admin: { condition: (_data, siblings) => siblings.serviceMode === 'selected', description: 'An empty selection intentionally displays no dynamic service cards.' }, fields: [{ name: 'pathname', type: 'text', required: true }] },
    { ...items, label: 'Additional manual cards' },
  ]),
  basic('products', 'Product showcase', [{ name: 'products', type: 'array', fields: [
    { name: 'name', type: 'text', required: true }, { name: 'story', type: 'textarea' },
    { name: 'technicalNotes', type: 'array', fields: [{ name: 'label', type: 'text', required: true }] },
    { name: 'image', type: 'upload', relationTo: 'media' }, { name: 'externalUrl', type: 'text' },
  ] }]),
  basic('caseStudies', 'Case Studies listing', listing),
  // Retain this old table until the staging import has converted its rows.
  // It is excluded from the editor picker below and never reads a Posts feed.
  basic('posts', 'Legacy listing (run staging import)', listing),
  basic('studioNotes', 'Studio photographs', [
    { name: 'notesSource', type: 'select', options: [{ label: 'Shared Site Settings photographs', value: 'shared' }, { label: 'This section’s photographs', value: 'custom' }], defaultValue: 'shared' },
    { name: 'compact', type: 'checkbox', defaultValue: false },
    { name: 'notes', type: 'array', admin: { condition: (_data, siblings) => siblings.notesSource === 'custom' }, fields: [
      { name: 'photo', type: 'upload', relationTo: 'media', required: true }, { name: 'caption', type: 'text', required: true }, { name: 'postUrl', type: 'text' },
    ] },
  ]),
  basic('contactForm', 'Contact Form', [{ name: 'submitLabel', type: 'text', defaultValue: 'Send message', admin: { description: 'Delivery address and sender are configured once in the admin-only Contact Settings global.' } }]),
  { slug: 'ticker', labels: { singular: 'Ticker', plural: 'Tickers' }, fields: [{ name: 'anchor', type: 'text' }, { name: 'items', type: 'array', fields: [{ name: 'label', type: 'text', required: true }] }] },
];

export const contentSections: Field = {
  name: 'sections', type: 'blocks', label: 'Page sections', blocks: sectionsBlocks,
  filterOptions: () => sectionsBlocks.filter(block => block.slug !== 'posts').map(block => block.slug),
  admin: { description: 'The complete ordered page body. Add, remove and drag sections to reorder. An empty list is intentional on upgraded pages. Hero, navigation and footer have their own controls.' },
};
