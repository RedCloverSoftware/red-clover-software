import { initialModules, initialSettingsExtras, initialGallery, initialShowcase } from './initial-copy.mjs';
import { services } from './services.mjs';

// Version 2 is an explicit ownership boundary. Empty arrays are intentional;
// defaults are only for documents created by releases with fixed templates.
export function resolvePageSections(page = {}, settings = {}) {
  if (page?.layoutVersion === 2) return unifyStudyListings(Array.isArray(page.sections) ? page.sections : []);
  const pathname = page?.pathname || '/';
  const defaults = initialModules[pathname] || {};
  const modules = page?.modules || {};
  const module = (key, fallback = defaults[key] || {}) => {
    const authored = modules[key] || {};
    const values = Object.fromEntries(Object.entries(authored).filter(([, value]) => value !== null && value !== undefined));
    // Legacy Payload groups eagerly gained empty items arrays. Preserve their
    // original fallback semantics during import; V2 blocks do not do this.
    if (Array.isArray(values.items) && !values.items.length && fallback.items) delete values.items;
    return { ...fallback, ...values };
  };
  const make = (blockType, copy = {}, extra = {}) => {
    const { lede, ...rest } = copy;
    return { blockType, ...rest, ...(lede !== undefined ? { intro: lede } : {}), ...extra };
  };
  const existing = Array.isArray(page?.sections) ? page.sections : [];
  const email = 'mailto:{{email}}';
  const notes = (key = 'notes', compact = false) => make('studioNotes', module(key), { compact, notesSource: 'shared', href: module(key).href || '{{instagramUrl}}' });
  let sections;

  if (pathname === '/') {
    const process = module('process');
    process.body = [process.body, '{{bookingStatus}}'].filter(Boolean).join('\n\n');
    process.items = modules.process?.items?.length ? modules.process.items : (settings.process?.length ? settings.process : initialSettingsExtras.process);
    const noteCopy = module('notes');
    if (/^field notes$/i.test(noteCopy.eyebrow || '') || noteCopy.eyebrow === 'Case Studies') noteCopy.eyebrow = 'Around the studio';
    sections = [
      { blockType: 'ticker', items: modules.ticker?.length ? modules.ticker : defaults.ticker },
      make('stats', module('studio')),
      make('gallery', { ...module('work'), body: undefined }, { gallery: page.portfolioGallery?.mode && page.portfolioGallery.mode !== 'inherit' ? page.portfolioGallery : initialGallery, aside: module('workAside'), showTeasers: true }),
      make('caseStudies', { heading: module('work').body || 'Behind the build' }, { limit: 2 }),
      make('serviceCards', module('services'), { serviceMode: 'all', anchor: 'services', items: [makeCard(module('fastCard'))] }),
      make('features', module('accessibility'), { variant: 'feature' }),
      make('steps', process, { theme: 'ink' }),
      make('studioNotes', noteCopy, { compact: true, notesSource: 'shared', href: noteCopy.href || '{{instagramUrl}}' }),
      ...existing,
    ];
  } else if (pathname === '/work') {
    const gallery = page.portfolioGallery || { mode: 'inherit' };
    sections = [
      make('gallery', module('work'), { gallery, inheritHomeGallery: !gallery.mode || gallery.mode === 'inherit' }),
      make('products', module('products'), { products: page.showcase?.length ? page.showcase : initialShowcase }),
      make('caseStudies', module('stories'), { limit: 0 }),
      ...existing,
      make('callout', module('closing'), { theme: 'ink' }),
    ];
  } else if (pathname === '/about-us') {
    sections = [
      ...(existing.length ? existing : [make('features', module('studio'))]),
      make('callout', module('agency'), { theme: 'ink', anchor: 'agencies' }),
      notes(),
    ];
  } else if (pathname === '/contact-us') {
    const brainstorm = module('brainstorm');
    const first = existing[0];
    const useFirst = first?.blockType === 'features';
    sections = [
      make('callout', module('contact'), { label: module('contact').label || '{{email}}', href: module('contact').href || email }),
      make('prose', { ...module('location'), heading: !modules.location?.heading || modules.location.heading === 'South Shore, Nova Scotia' ? '{{location}}' : modules.location.heading }),
      make('features', { ...brainstorm, ...(useFirst ? first : {}) }, { theme: 'ink', label: brainstorm.label || 'Email the studio', href: brainstorm.href || email }),
      ...(useFirst ? existing.slice(1) : existing),
    ];
    if (!sections.some(section => section.blockType === 'contactForm')) sections.splice(1, 0, defaultContactForm());
  } else if (pathname === '/small-business') {
    sections = [
      ...(existing.length ? existing : [make('steps', module('fast')), make('features', module('essentials'))]),
      make('callout', module('closing'), { theme: 'ink', href: module('closing').href || `${email}?subject=Small%20business%20website` }),
    ];
  } else if (pathname === '/services') {
    sections = [make('serviceCards', module('services'), { serviceMode: 'all' }), ...existing];
  } else if (pathname.startsWith('/services/')) {
    const service = services.find(item => pathname === `/services/${item.slug}`);
    if (!service) return existing;
    const sharedProcess = { ...initialSettingsExtras.serviceProcess, ...clean(settings.serviceProcess), items: settings.process?.length ? settings.process : initialSettingsExtras.process };
    sections = [
      ...(existing.length ? existing : [
        make('features', module('details')),
        make('steps', pathname === '/services/accessibility' ? module('method') : sharedProcess, { theme: 'ink' }),
      ]),
      make('callout', module('closing'), { href: module('closing').href || `${email}?subject=${encodeURIComponent(service.title)}` }),
    ];
  } else if (pathname === '/case-studies' || pathname === '/blog') {
    const original = initialModules['/case-studies'];
    const listing = module('notes', original.notes);
    const empty = module('empty', original.empty);
    // The old listing talked about posts. Only replace exact shipped phrases;
    // custom headings and descriptions remain editorially owned.
    if (listing.heading === 'Latest notes.') listing.heading = original.notes.heading;
    if (listing.eyebrow === 'Technical writing') listing.eyebrow = original.notes.eyebrow;
    if (listing.lede === 'Dated, sourced, and written to be skimmed.') listing.lede = original.notes.lede;
    if (empty.heading === 'The first note is on its way.') empty.heading = original.empty.heading;
    sections = [make('caseStudies', listing, { limit: 0, emptyHeading: empty.heading, emptyBody: empty.lede, label: empty.label, href: empty.href || '/contact-us' }), ...existing];
  } else {
    sections = existing;
  }
  return unifyStudyListings(sections.map(section => renameFieldNotes(section)));
}

function clean(value) {
  return Object.fromEntries(Object.entries(value || {}).filter(([, item]) => item !== null && item !== undefined));
}
function makeCard(copy) {
  return { title: copy.heading, description: copy.lede, label: copy.label, href: copy.href };
}
export function defaultContactForm() {
  return { blockType: 'contactForm', heading: 'Tell me about your project.', intro: 'Send a few lines and the studio will reply by email.', submitLabel: 'Send message' };
}
export function initialPageSections(pathname, settings = {}) {
  return resolvePageSections({ pathname }, settings);
}
export function resolveStudySections(study = {}, settings = {}) {
  if (study.layoutVersion === 2) return unifyStudyListings(Array.isArray(study.sections) ? study.sections : []);
  return [
    ['brief', 'The brief.', study.brief],
    ['stuck', 'What was stuck.', study.stuck],
    ['changed', 'What changed.', study.changed],
    ['handover', 'Hand-over.', study.handOver],
    ['metrics', 'On the numbers', study.metricsNote],
  ].filter(([, , body]) => typeof body === 'string' && body.trim()).map(([anchor, heading, body]) => ({ blockType: 'prose', anchor, heading, body })).concat([
    { blockType: 'callout', heading: 'Have a similar project?', label: settings.articleAside?.studyContactLabel || 'Discuss a similar build', href: '/contact-us' },
  ]);
}
// Migration-only reader for the discontinued Posts collection.
export function resolveLegacyPostSections(post = {}, settings = {}) {
  if (post.layoutVersion === 2) return unifyStudyListings(Array.isArray(post.sections) ? post.sections : []);
  const aside = settings.articleAside || {};
  return [
    ...(post.body ? [{ blockType: 'prose', body: post.body }] : []),
    { blockType: 'callout', heading: aside.blogEyebrow || 'Keep the conversation going', body: aside.blogBody || 'Have a technical question or a live project where this matters?', label: aside.blogEmailLabel || 'Email the studio', href: '/contact-us' },
    { blockType: 'prose', label: renameFieldNotes({ label: aside.blogIndexLabel || 'All Case Studies' }).label, href: '/case-studies' },
  ];
}

/** Only one public feed. Preserve all authored copy while changing old listing rows. */
export function unifyStudyListings(sections = []) {
  return sections.map(section => {
    if (section.blockType !== 'posts') return section;
    // A different block table requires a fresh row ID when the importer saves it.
    const { id, ...copy } = section;
    return { ...copy, blockType: 'caseStudies' };
  });
}

// Rename editorial values, never media URLs, filenames, IDs, slugs or keys.
const editorialKeys = new Set(['title', 'headline', 'heading', 'eyebrow', 'lede', 'intro', 'body', 'label', 'description', 'metaTitle', 'metaDescription', 'primaryLabel', 'caption', 'alt', 'emptyHeading', 'emptyBody', 'actionLabel', 'blogIndexLabel', 'blogEyebrow', 'blogBody', 'blogEmailLabel', 'studyContactLabel']);
const linkKeys = new Set(['url', 'href', 'primaryHref']);
export function renameFieldNotes(value, key = '') {
  if (typeof value === 'string') {
    if (linkKeys.has(key) && (value === '/blog' || value === '/blog/')) return '/case-studies';
    return editorialKeys.has(key) ? value.replace(/field notes/gi, 'Case Studies') : value;
  }
  if (Array.isArray(value)) return value.map(item => renameFieldNotes(item, key));
  if (value && typeof value === 'object') return Object.fromEntries(Object.entries(value).map(([childKey, item]) => [childKey, renameFieldNotes(item, childKey)]));
  return value;
}
