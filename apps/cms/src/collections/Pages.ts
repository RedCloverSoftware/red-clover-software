import type { CollectionConfig } from 'payload';
import { randomUUID } from 'node:crypto';
import { isAdmin } from '../access/isAdmin';
import { authenticated } from '../access/authenticated';
import { normalizePath } from '../hooks/normalizePath';
import { seoFields } from '../fields/seo';
import { pageModules, portfolioGallery } from '../fields/pageModules';
import { contentSections } from '../fields/sections';
import { pagePathError } from '../../../../packages/content/routes.mjs';

export const Pages: CollectionConfig = {
  slug: 'pages',
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'pathname', '_status'],
    livePreview: { url: ({ data }) => {
      const base = process.env.SITE_BASE_URL || 'http://127.0.0.1:4321';
      const knownPaths = ['/', '/services','/services/marketing-sites','/services/web-apps','/services/rescue','/services/accessibility','/small-business','/about-us','/work','/contact-us','/case-studies','/blog','/404'];
      const pathname = data.pathname === '/blog' ? '/case-studies' : typeof data.pathname === 'string' && knownPaths.includes(data.pathname) ? data.pathname : '/preview';
      return `${base.replace(/\/$/, '')}${pathname === '/' ? '/' : pathname}?livePreview=1&pathname=${encodeURIComponent(String(data.pathname || ''))}`;
    } },
  },
  versions: { drafts: true, maxPerDoc: 30 },
  access: { read: ({ req }) => authenticated({ req }) ? true : { _status: { equals: 'published' } }, readVersions: isAdmin, create: isAdmin, update: isAdmin, delete: isAdmin },
  hooks: { beforeValidate: [({ data, operation }) => {
    if (data && operation === 'create' && data.layoutVersion == null) { data.layoutVersion = 2; data.sections ??= []; }
    return data;
  }] },
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'pathname', type: 'text', required: true, unique: true, validate: value => pagePathError(value) || true,
      hooks: { beforeValidate: [normalizePath], beforeDuplicate: [() => `/page-copy-${randomUUID()}`] },
      admin: { description: 'e.g. /, /about-us, /work, /contact-us or /services/web-apps. Reserved blog and case study paths are separate collections.' } },
    // Legacy seed status is retained for existing databases; Payload's _status
    // now controls publication and the public build. The backfill publishes
    // previously published rows after the additive migration.
    { name: 'status', type: 'select', options: ['draft', 'published'], admin: { hidden: true } },
    // Override the existing generated field, retaining its database column.
    { name: '_status', type: 'select', options: ['draft', 'published'], admin: { hidden: true }, hooks: { beforeDuplicate: [() => 'draft'] } },
    { name: 'eyebrow', type: 'text', admin: { description: 'Optional screen reader context inside the page heading. Not displayed visually. Write a distinct, useful subject rather than a keyword list.' } },
    { name: 'headline', type: 'text', admin: { description: 'Optional H1; title is the fallback.' } },
    { name: 'lede', type: 'textarea' },
    { name: 'primaryLabel', type: 'text' },
    { name: 'primaryHref', type: 'text', admin: { description: 'Internal /path or https:// URL.' } },
    { name: 'leadImage', type: 'upload', relationTo: 'media' },
    { name: 'showHero', type: 'checkbox', defaultValue: true, admin: { description: 'Hide the designed page header while retaining one accessible page title.' } },
    { name: 'heroLinks', type: 'array', label: 'Home hero secondary links', admin: { condition: (data) => data.pathname === '/' }, fields: [{ name: 'label', type: 'text', required: true }, { name: 'url', type: 'text', required: true }] },
    { name: 'serviceCard', type: 'group', admin: { condition: (data) => String(data.pathname || '').startsWith('/services/'), description: 'Used by Service cards sections anywhere on the site.' }, fields: [
      { name: 'heading', type: 'text' }, { name: 'description', type: 'textarea' }, { name: 'label', type: 'text' },
      { name: 'hidden', type: 'checkbox', defaultValue: false }, { name: 'order', type: 'number', defaultValue: 0 },
    ] },
    { name: 'layoutVersion', type: 'number', admin: { hidden: true } },
    pageModules,
    portfolioGallery,
    contentSections,
    { name: 'showcase', type: 'array', maxRows: 2, admin: { condition: (data) => data.layoutVersion !== 2 && Boolean(data.id), description: 'Legacy product overrides. The staging import moves these into Product showcase sections.' }, fields: [
      { name: 'name', type: 'text', required: true }, { name: 'story', type: 'textarea', required: true },
      { name: 'technicalNotes', type: 'array', maxRows: 4, fields: [{ name: 'label', type: 'text', required: true }] },
      { name: 'image', type: 'upload', relationTo: 'media' }, { name: 'externalUrl', type: 'text' },
    ] },
    ...seoFields,
  ],
};
