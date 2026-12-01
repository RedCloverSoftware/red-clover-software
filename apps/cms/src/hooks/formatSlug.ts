import type { FieldHook } from 'payload'
import { slugify } from '../utilities/slugify'

export const formatSlug =
  (fallbackField = 'title'): FieldHook =>
  ({ value, data, operation, originalDoc }) => {
    if (operation === 'update' && value === undefined) return originalDoc?.slug
    if (operation === 'update' && (value === null || value === '')) return value
    const source = value || data?.[fallbackField]
    if (!source) return value
    return slugify(String(source))
  }
