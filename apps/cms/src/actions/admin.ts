'use server';

import config from '@payload-config';
import { getPayload } from 'payload';
import { logout } from '@payloadcms/next/auth';
import { cookies, headers } from 'next/headers';
import { redirect } from 'next/navigation';
import { requireAdminGate } from '../security/requireAdminGate';
import { production } from '../security/httpBoundary';

export async function signOut(_previous: { error: string }, _form: FormData): Promise<{ error: string }> {
  await requireAdminGate(true);
  let destination = '/admin/login';
  if (production) {
    const origin = process.env.CMS_ADMIN_LOGIN_ORIGIN || '';
    const client = process.env.CMS_ADMIN_CLIENT_ID || '';
    const landing = process.env.CMS_ADMIN_LOGOUT_URI || '';
    // All redirects are deployment configuration, never form/query input.
    if (!/^https:\/\/[a-z0-9-]+\.auth\.us-east-1\.amazoncognito\.com$/.test(origin) || !/^[a-z0-9]+$/.test(client)) return { error: 'AWS sign-out is not configured. Contact the deployment administrator.' };
    try {
      const url = new URL(landing);
      if (url.protocol !== 'https:' || url.username || url.password || url.pathname !== '/' || url.search || url.hash) throw new Error();
    } catch { return { error: 'AWS sign-out is not configured. Contact the deployment administrator.' }; }
    const url = new URL('/logout', origin);
    url.searchParams.set('client_id', client);
    url.searchParams.set('logout_uri', landing);
    destination = url.toString();
  }
  try {
    // Use Payload's supported helper so its revocable session is ended too.
    await logout({ config, allSessions: false });
  } catch { return { error: 'Sign-out could not finish. Retry when the CMS is available; this session has not been confirmed closed.' }; }
  if (production) {
    const jar = await cookies();
    const names = new Set(['RCAdminSession', 'RCAdminSession-0', 'RCAdminSession-1', 'RCAdminSession-2', 'RCAdminSession-3']);
    for (const cookie of jar.getAll()) if (/^RCAdminSession(?:-\d+)?$/.test(cookie.name)) names.add(cookie.name);
    for (const name of names) jar.set(name, '', { path: '/', httpOnly: true, secure: true, sameSite: 'lax', maxAge: 0, expires: new Date(0) });
  }
  redirect(destination);
}

export async function readPreviewMedia(ids: unknown) {
  await requireAdminGate(true);
  if (!Array.isArray(ids) || ids.length > 50 || ids.some(id => !Number.isSafeInteger(id) || id < 1)) throw new Error('Invalid preview image selection.');
  const unique = [...new Set<number>(ids)];
  if (!unique.length) return [];
  const payload = await getPayload({ config });
  const { user } = await payload.auth({ headers: new Headers(await headers()) });
  if (user?.collection !== 'users') throw new Error('Sign in again to load preview images.');
  const result = await payload.find({ collection: 'media', user, overrideAccess: false, depth: 0, pagination: false,
    limit: unique.length, where: { id: { in: unique } }, select: { url: true, alt: true, width: true, height: true } });
  return result.docs.map(doc => ({ id: doc.id, url: doc.url, alt: doc.alt, width: doc.width, height: doc.height }));
}
