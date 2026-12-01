import type { CollectionConfig } from 'payload'
import { isAdmin } from '../access/isAdmin'
import { authenticated } from '../access/authenticated'

export const Users: CollectionConfig = {
  slug: 'users',
  disableDuplicate: true,
  admin: {
    useAsTitle: 'email',
    defaultColumns: ['email', 'name'],
    description: 'Every user is a trusted administrator. Create a separate Cognito account as well for AWS access. You cannot delete the account you are currently using.',
  },
  auth: {
    // Keep Payload's revocable sessions; these settings retain its existing
    // generated auth fields and do not introduce a new role/session schema.
    useSessions: true,
    useAPIKey: false,
    tokenExpiration: 2 * 60 * 60,
    maxLoginAttempts: 5,
    lockTime: 15 * 60 * 1000,
    removeTokenFromResponses: true,
    cookies: { secure: process.env.NODE_ENV === 'production', sameSite: 'Strict' },
  },
  access: {
    read: isAdmin,
    create: isAdmin,
    update: isAdmin,
    delete: ({ req }) => authenticated({ req }) && req.user ? { id: { not_equals: req.user.id } } : false,
    admin: authenticated,
    unlock: isAdmin,
  },
  fields: [
    // Override the generated virtual password field, never store plaintext.
    { name: 'password', type: 'text', virtual: true, hidden: true, minLength: 16, maxLength: 256 },
    {
      name: 'name',
      type: 'text',
      required: true,
    },
  ],
  timestamps: true,
}
