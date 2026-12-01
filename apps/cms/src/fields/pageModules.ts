import type { Field } from 'payload';

const moduleField = (name: string, label: string, paths: string[]): Field => ({
  name, label, type: 'group',
  admin: { condition: (data) => paths.includes(String(data.pathname || '')) },
  fields: [
    { name: 'eyebrow', type: 'text', admin: { description: 'Optional screen reader context read as part of the heading. Not visible on the page. Use a useful subject, not a number or SEO keyword list.' } },
    { name: 'heading', type: 'text' },
    { name: 'lede', type: 'textarea' },
    { name: 'body', type: 'textarea', admin: { description: 'Optional second paragraph.' } },
    { name: 'label', type: 'text', admin: { description: 'Optional action text.' } },
    { name: 'href', type: 'text', admin: { description: 'Internal path, HTTPS URL or mailto address.' } },
    { name: 'items', type: 'array', fields: [
      { name: 'title', type: 'text', required: true },
      { name: 'description', type: 'textarea' },
      { name: 'label', type: 'text', admin: { description: 'Optional short label or statistic.' } },
    ] },
  ],
});

export const pageModules: Field = {
  name: 'modules', type: 'group', label: 'Page sections',
  admin: { condition: (data) => data.layoutVersion !== 2 && Boolean(data.id), description: 'Legacy copy retained for existing databases. Run the staging import to move this content into the ordered section editor.' },
  fields: [
    moduleField('studio', 'Studio introduction', ['/', '/about-us']),
    moduleField('work', 'Portfolio introduction', ['/', '/work']),
    moduleField('workAside', 'Portfolio sidebar', ['/']),
    moduleField('accessibility', 'Accessibility feature', ['/']),
    moduleField('services', 'Services introduction or service card', ['/', '/services', '/services/marketing-sites', '/services/web-apps', '/services/rescue', '/services/accessibility']),
    moduleField('fastCard', 'Small-business card', ['/']),
    moduleField('process', 'Process introduction', ['/']),
    moduleField('notes', 'Studio notes', ['/', '/about-us', '/blog']),
    moduleField('agency', 'Agency partnerships', ['/about-us']),
    moduleField('products', 'Independent products', ['/work']),
    moduleField('stories', 'Project stories', ['/work']),
    moduleField('contact', 'Email invitation', ['/contact-us']),
    moduleField('location', 'Location', ['/contact-us']),
    moduleField('brainstorm', 'First brainstorm', ['/contact-us']),
    moduleField('fast', 'Fast lane process', ['/small-business']),
    moduleField('essentials', 'Fast lane essentials', ['/small-business']),
    moduleField('closing', 'Closing invitation', ['/work', '/small-business', '/services/marketing-sites', '/services/web-apps', '/services/rescue', '/services/accessibility']),
    moduleField('details', 'Service detail', ['/services/marketing-sites', '/services/web-apps', '/services/rescue', '/services/accessibility']),
    moduleField('method', 'Accessibility evaluation process', ['/services/accessibility']),
    moduleField('empty', 'Legacy empty listing', ['/blog']),
    { name: 'ticker', type: 'array', label: 'Hero ticker', maxRows: 8, admin: { condition: (data) => data.pathname === '/' }, fields: [{ name: 'label', type: 'text', required: true }] },
    { name: 'heroLinks', type: 'array', label: 'Hero secondary links', maxRows: 3, admin: { condition: (data) => data.pathname === '/' }, fields: [
      { name: 'label', type: 'text', required: true }, { name: 'url', type: 'text', required: true, admin: { description: 'Use {{email}} to insert the contact address.' } },
    ] },
  ],
};

export const portfolioGallery: Field = {
  name: 'portfolioGallery', type: 'group', label: 'Mobile work gallery',
  admin: { condition: (data) => data.layoutVersion !== 2 && Boolean(data.id) && ['/', '/work'].includes(String(data.pathname || '')), description: 'Home defaults to the six images shipped with the site. Work inherits Home unless you select its own mode. Uploaded images require preserving apps/cms/media when moving a local DB.' },
  fields: [
    { name: 'mode', type: 'select', options: [{ label: 'Use Home gallery (Work only)', value: 'inherit' }, { label: 'Six shipped site screenshots (no upload needed)', value: 'site' }, { label: 'Separate uploaded images', value: 'images' }, { label: 'One uploaded screenshot sheet', value: 'sheet' }], defaultValue: 'inherit', required: true,
      admin: { description: 'Shipped images live under /assets/work/ in the site project. To replace them, choose uploaded images or an uploaded sheet. Preserve apps/cms/media when moving local databases between project folders.' } },
    { name: 'sheet', type: 'upload', relationTo: 'media', admin: { condition: (_data, siblings) => siblings.mode === 'sheet', description: 'Upload the complete strip once. Uploaded source dimensions are read automatically.' } },
    { name: 'direction', type: 'select', options: ['horizontal', 'vertical'], defaultValue: 'horizontal', admin: { condition: (_data, siblings) => siblings.mode === 'sheet' } },
    { name: 'offsetPx', type: 'number', min: 1, admin: { condition: (_data, siblings) => siblings.mode === 'sheet', description: 'Distance in SOURCE pixels from one screenshot start to the next; can be fractional.' } },
    { name: 'cropWidthPx', type: 'number', min: 1, admin: { condition: (_data, siblings) => siblings.mode === 'sheet', description: 'Width in source pixels of a single screenshot viewport.' } },
    { name: 'cropHeightPx', type: 'number', min: 1, admin: { condition: (_data, siblings) => siblings.mode === 'sheet', description: 'Height in source pixels of a single screenshot viewport.' } },
    { name: 'slides', type: 'array', maxRows: 12, admin: { condition: (_data, siblings) => siblings.mode === 'images' || siblings.mode === 'sheet', description: 'Each row is one slide. Sheet mode uses the row order as the crop index; separate-images mode uses its uploaded image.' }, fields: [
      { name: 'name', type: 'text', required: true, admin: { description: 'Visible caption.' } },
      { name: 'alt', type: 'text', required: true, admin: { description: 'What this particular screenshot shows.' } },
      { name: 'image', type: 'upload', relationTo: 'media', admin: { description: 'Required for separate-images mode; ignored for tiled sheets.' } },
    ] },
  ],
};
