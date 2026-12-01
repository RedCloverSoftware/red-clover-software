import type { CollectionConfig, Field } from 'payload';
import { formatSlug } from '../hooks/formatSlug';
import { seoFields } from '../fields/seo';
import { contentSections } from '../fields/sections';

// Read only through an explicit Local API override in import-staging.ts.
// Keeping the original slug and fields prevents development schema push from
// dropping pre-upgrade content before it has been copied and backed up.
export const LegacyPosts: CollectionConfig = {
  slug: 'posts',
  labels: { singular: 'Legacy post archive', plural: 'Legacy post archive' },
  admin: { hidden: true },
  access: { read: () => false, create: () => false, update: () => false, delete: () => false },
  fields: [
    { name: 'caseStudyMigratedAt', type: 'date', admin: { hidden: true } },
    { name: 'caseStudyTargetId', type: 'text', admin: { hidden: true } },
    { name: 'title', type: 'text', required: true },
    { name: 'slug', type: 'text', required: true, unique: true, hooks: { beforeValidate: [formatSlug()] } },
    { name: 'status', type: 'select', required: true, defaultValue: 'draft', options: ['draft', 'published'] },
    { name: 'showHero', type: 'checkbox', defaultValue: true, label: 'Show title and introduction' },
    { name: 'showMeta', type: 'checkbox', defaultValue: true, label: 'Show date and author' },
    { name: 'layoutVersion', type: 'number', admin: { hidden: true } },
    { name: 'topic', type: 'text', admin: { description: 'e.g. Engineering, Security, Product.' } },
    { name: 'excerpt', type: 'textarea', required: true },
    { name: 'authorName', type: 'text', defaultValue: 'Red Clover Software' },
    { name: 'publishedAt', type: 'date', required: true, defaultValue: () => new Date().toISOString() },
    { name: 'heroImage', type: 'upload', relationTo: 'media' },
    { ...contentSections, filterOptions: () => true } as Field,
    { name: 'body', type: 'textarea', admin: { condition: data => data.layoutVersion !== 2 && Boolean(data.id), description: 'Legacy Markdown body. The staging import moves it into a Prose section. Include direct source links for time-sensitive technical news.' } },
    ...seoFields,
  ],
};
