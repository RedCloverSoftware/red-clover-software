import type { CollectionConfig } from 'payload';

// Unique reservations, not read/increment/write counters: concurrent instances
// cannot exceed the allowance. Contains no message bodies or raw IP addresses.
export const ContactRateLimits: CollectionConfig = {
  slug: 'contact-rate-limits',
  admin: { hidden: true },
  access: { read: () => false, create: () => false, update: () => false, delete: () => false },
  timestamps: false,
  fields: [
    { name: 'key', type: 'text', required: true, unique: true },
    { name: 'bucket', type: 'text', required: true, index: true },
    { name: 'expiresAt', type: 'date', required: true, index: true },
  ],
};
