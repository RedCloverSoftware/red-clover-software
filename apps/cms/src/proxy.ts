import { NextResponse, type NextRequest } from 'next/server';
import { verifiedAdminGate } from './security/adminGate';
import { canonicalPath, emptyReadBody, hasPayloadCredentials, production, publicContentPaths, publicMediaPath, publicRequestHeadersOK, rejection, sameAdminOrigin } from './security/httpBoundary';

export async function proxy(request: NextRequest) {
  const path = canonicalPath(request);
  if (!path) return rejection(400);
  if (path === '/api/og' || path === '/api/graphql' || path === '/api/graphql-playground' || path === '/_next/image' ||
    (production && (path === '/api/users/first-register' || path.startsWith('/admin/create-first-user')))) return rejection(404);
  const read = request.method === 'GET' || request.method === 'HEAD';
  if ((read && (path === '/api/health' || publicContentPaths.has(path) || publicMediaPath(path))) ||
    (path === '/api/contact' && ['POST', 'OPTIONS'].includes(request.method))) {
    if (!publicRequestHeadersOK(request) || (read && !emptyReadBody(request))) return rejection(400);
    // Credentials never fall through to anonymous Payload REST. Health and
    // contact deliberately do not authenticate/consume any supplied token.
    if (read && path !== '/api/health' && hasPayloadCredentials(request.headers) && !await verifiedAdminGate(request.headers)) return rejection();
    return NextResponse.next();
  }
  // This covers admin pages, server actions, auth/recovery endpoints, hidden
  // framework collections, upload writes and all unrecognized paths.
  if (!await verifiedAdminGate(request.headers)) return rejection();
  if (!read && request.method !== 'OPTIONS' && !sameAdminOrigin(request.headers)) return rejection();
  const response = NextResponse.next();
  response.headers.set('Cache-Control', 'private, no-store');
  return response;
}

// No asset/file-extension exclusion: those are common authentication bypasses.
export const config = { matcher: '/:path*' };
