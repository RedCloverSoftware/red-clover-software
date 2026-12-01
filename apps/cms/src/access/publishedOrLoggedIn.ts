import type { Access } from 'payload'
import { authenticated } from './authenticated'

export const publishedOrLoggedIn: Access = ({ req }) => {
  if (authenticated({ req })) return true

  return {
    status: {
      equals: 'published',
    },
  }
}
