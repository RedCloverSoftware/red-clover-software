import type { CollectionConfig } from 'payload';
import { randomUUID } from 'node:crypto';
import { publishedOrLoggedIn } from '../access/publishedOrLoggedIn';
import { isAdmin } from '../access/isAdmin';
import { authenticated } from '../access/authenticated';
import { formatSlug } from '../hooks/formatSlug';
import { seoFields } from '../fields/seo';
import { contentSections } from '../fields/sections';
import { resolveStudySections } from '../../../../packages/content/page-sections.mjs';
import { studySlugError } from '../../../../packages/content/routes.mjs';

export const CaseStudies: CollectionConfig = {
  slug: 'case-studies',
  labels: { singular: 'Case Study', plural: 'Case Studies' },
  defaultSort: '-publishedAt',
  admin: { useAsTitle: 'title', defaultColumns: ['title', 'slug', 'status', 'publishedAt'], description: 'Published entries appear in Case Studies and any Case Studies section. The public site is rebuilt for AWS; local Astro shows published changes on refresh.' },
  access: { read: publishedOrLoggedIn, create: isAdmin, update: isAdmin, delete: isAdmin },
  hooks: {
    beforeValidate: [({ data, operation }) => {
      if (operation === 'create' && data && data.layoutVersion == null) {
        data.sections = Array.isArray(data.sections) ? data.sections : resolveStudySections(data);
        data.layoutVersion = 2;
      }
      return data;
    }],
  },
  fields: [
    { name: 'title', type: 'text', required: true },
    { name: 'slug', type: 'text', unique: true, required: true, validate: value => studySlugError(value) || true,
      hooks: { beforeValidate: [formatSlug()], beforeDuplicate: [() => `study-copy-${randomUUID()}`] } },
    { name: 'status', type: 'select', required: true, defaultValue: 'draft', options: ['draft', 'published'], hooks: { beforeDuplicate: [() => 'draft'] }, admin: { description: 'Choose Published and save to include this case study on the public website. Duplicates start as drafts with a new slug.' } },
    { name: 'showHero', type: 'checkbox', defaultValue: true, label: 'Show title and introduction' },
    { name: 'showFacts', type: 'checkbox', defaultValue: true, label: 'Show project facts' },
    { name: 'showMeta', type: 'checkbox', defaultValue: false, label: 'Show publication date, topic and author' },
    { name: 'authorName', type: 'text' },
    { name: 'topic', type: 'text', admin: { description: 'Optional topic displayed with the date and author. All entries are Case Studies.' } },
    { name: 'legacyPostId', type: 'text', unique: true, admin: { hidden: true }, access: { read: () => false, create: () => false, update: () => false }, hooks: { beforeDuplicate: [() => null] } },
    { name: 'legacyPostSlug', type: 'text', unique: true, admin: { hidden: true }, access: { create: () => false, update: () => false }, hooks: { beforeDuplicate: [() => null] } },
    { name: 'layoutVersion', type: 'number', admin: { hidden: true } },
    { name: 'nameWithheld', type: 'checkbox', defaultValue: false },
    { name: 'clientName', type: 'text', access: { read: ({ req, doc }) => authenticated({ req }) || doc?.nameWithheld === false }, admin: { description: 'Leave blank when name is withheld. Never name a client without permission.' } },
    { name: 'clientLogo', type: 'upload', relationTo: 'media', access: { read: ({ req, doc }) => authenticated({ req }) || doc?.nameWithheld === false }, admin: { description: 'Optional. Publish only with client permission. Withheld names also hide this relationship from public reads; uploaded media remains public.' } },
    { name: 'sector', type: 'text' },
    { name: 'summary', type: 'textarea', required: true },
    { name: 'facts', type: 'group', fields: [
      { name: 'scope', type: 'text' }, { name: 'stack', type: 'text' }, { name: 'timeline', type: 'text' }, { name: 'team', type: 'text' },
    ] },
    { name: 'leadImage', type: 'upload', relationTo: 'media' },
    contentSections,
    { name: 'brief', type: 'textarea', admin: { condition: data => data.layoutVersion !== 2 && Boolean(data.id), description: 'Legacy copy; the staging import moves this into an editable Prose section.' } },
    { name: 'stuck', type: 'textarea', admin: { condition: data => data.layoutVersion !== 2 && Boolean(data.id) } },
    { name: 'changed', type: 'textarea', admin: { condition: data => data.layoutVersion !== 2 && Boolean(data.id) } },
    { name: 'handOver', type: 'textarea', admin: { condition: data => data.layoutVersion !== 2 && Boolean(data.id) } },
    { name: 'metricsNote', type: 'textarea', admin: { condition: data => data.layoutVersion !== 2 && Boolean(data.id), description: 'When metrics are private, state that explicitly; do not invent outcomes.' } },
    { name: 'publishedAt', type: 'date', required: true, defaultValue: () => new Date().toISOString() },
    ...seoFields,
  ],
};
