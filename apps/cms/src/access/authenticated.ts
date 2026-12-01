import type { PayloadRequest } from 'payload';

// Admin access accepts a boolean, whereas collection Access may return a query.
// Only accounts from the deliberately admin-only Users collection are editors.
// A future customer/auth collection must not silently inherit CMS privileges.
export const authenticated = ({ req }: { req: PayloadRequest }): boolean => req.user?.collection === 'users';
