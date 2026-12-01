import type { Field } from 'payload';

export const seoFields: Field[] = [
  { name: 'metaTitle', type: 'text', admin: { description: 'Optional. Defaults to Title · Red Clover Software.' } },
  { name: 'metaDescription', type: 'textarea', admin: { description: 'Optional. Defaults to the lede or excerpt.' } },
  { name: 'shareImage', type: 'upload', relationTo: 'media', admin: { description: 'Optional 1200 × 630 share image.' } },
];
