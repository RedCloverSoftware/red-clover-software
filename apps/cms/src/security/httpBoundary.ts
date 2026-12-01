// This file deliberately has no Payload/Next bootstrap dependencies.
export const production = process.env.NODE_ENV === 'production';
export const publicContentPaths = new Set(['/api/pages', '/api/case-studies', '/api/globals/header', '/api/globals/footer', '/api/globals/site-settings']);

export function canonicalPath(request: Request): string | undefined {
  try {
    const raw = new URL(request.url).pathname;
    if (raw.length > 1024 || /%(?:2f|5c|25|00)/i.test(raw)) return;
    const path = decodeURIComponent(raw);
    if (/[\\\x00-\x1f\x7f]/.test(path) || path.includes('//') || path.split('/').some(part => part === '.' || part === '..')) return;
    return path;
  } catch { return; }
}

export function publicMediaPath(path: string): boolean {
  const prefix = '/api/media/file/';
  if (!path.startsWith(prefix)) return false;
  const name = path.slice(prefix.length);
  // Public media is a single raster filename, never an arbitrary S3 key/prefix.
  return name.length <= 240 && !name.startsWith('.') && /^[\p{L}\p{M}\p{N} _().-]+\.(?:png|jpe?g|webp)$/iu.test(name);
}

export function hasPayloadCredentials(headers: Headers): boolean {
  return headers.has('authorization') || /(?:^|;)\s*payload-token\s*=/.test(headers.get('cookie') || '');
}

export function publicRequestHeadersOK(request: Request): boolean {
  // A public URL must not be a tunnel into an RSC action, method override or
  // framework route. Apply this before body parsing and again in route handlers.
  return !['next-action', 'next-url', 'next-router-state-tree', 'next-router-prefetch', 'next-router-segment-prefetch',
    'rsc', 'x-payload-http-method-override', 'x-http-method-override', 'x-method-override',
    'x-http-method', 'x-middleware-subrequest', 'x-middleware-rewrite', 'x-invoke-path', 'x-invoke-query',
    'x-matched-path', 'x-now-route-matches', 'x-nextjs-data'].some(name => request.headers.has(name));
}

export function emptyReadBody(request: Request): boolean {
  return !request.headers.has('transfer-encoding') && !request.headers.has('content-encoding') &&
    (!request.headers.has('content-length') || request.headers.get('content-length') === '0');
}

export function sameAdminOrigin(headers: Headers): boolean {
  if (!production) return true;
  try { return headers.get('origin') === new URL(process.env.CMS_PUBLIC_URL || '').origin; }
  catch { return false; }
}

export function rejection(status = 403): Response {
  return Response.json({ error: status === 429 ? 'Too many requests.' : 'Request not permitted.' }, {
    status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff', ...(status === 429 ? { 'Retry-After': '60' } : {}) },
  });
}
