import type { CollectionConfig } from 'payload';

/** Internal receipt makes retries after a committed first-launch import safe. */
export const ContentImports: CollectionConfig = {
  slug: 'content-imports',
  admin: { hidden: true },
  access: { read: () => false, create: () => false, update: () => false, delete: () => false },
  fields: [
    { name: 'fingerprint', type: 'text', required: true, unique: true },
    { name: 'sourceCreatedAt', type: 'date', required: true },
    { name: 'finishedAt', type: 'date', required: true },
  ],
};
