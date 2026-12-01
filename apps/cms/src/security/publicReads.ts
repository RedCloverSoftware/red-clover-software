import type { Payload } from 'payload';
import { clientKey } from '../contact/rateLimit';
import { publicContentPaths, rejection } from './httpBoundary';

const cache = new Map<string, { body: string; expires: number; bytes: number }>();
const inFlight = new Map<string, Promise<string>>();
let activeReads = 0;
const waitingReads: Array<() => void> = [];
let cacheBytes = 0;
let window = -1;
let total = 0;
const clients = new Map<string, number>();

// Astro/Live Preview fetch several globals and collections concurrently. Queue
// that ordinary burst, but bound the distinct pending keys below to ten total.
async function withReadSlot<T>(work: () => Promise<T>): Promise<T> {
  if (activeReads >= 2) await new Promise<void>(resolve => waitingReads.push(resolve));
  else activeReads++;
  try { return await work(); }
  finally {
    const next = waitingReads.shift();
    if (next) next(); // Hand over the existing slot without admitting a third reader.
    else activeReads--;
  }
}

export function admitPublicRead(request: Request, media = false): boolean {
  const key = clientKey(request);
  if (!key) return false;
  const now = Math.floor(Date.now() / 60_000);
  if (window !== now) { window = now; total = 0; clients.clear(); }
  const bucket = `${media ? 'media' : 'content'}:${key}`;
  const count = clients.get(bucket) || 0;
  if (total >= 600 || count >= (media ? 240 : 90) || (!clients.has(bucket) && clients.size >= 1024)) return false;
  total++;
  clients.set(bucket, count + 1);
  return true;
}

function number(value: string | null, fallback: number, min: number, max: number): number {
  if (value === null) return fallback;
  if (!/^(0|[1-9]\d*)$/.test(value) || Number(value) < min || Number(value) > max) throw new Error('query');
  return Number(value);
}

function query(request: Request, path: string) {
  const url = new URL(request.url);
  if (url.search.length > 1024) throw new Error('query');
  const params = url.searchParams;
  const global = path.startsWith('/api/globals/');
  const collection = path === '/api/pages' ? 'pages' : 'case-studies';
  const statusField = collection === 'pages' ? '_status' : 'status';
  const sort = collection === 'pages' ? 'pathname,id' : '-publishedAt,-id';
  const allowed = new Set(global ? ['depth'] : ['depth', 'limit', 'page', 'sort', `where[${statusField}][equals]`, ...(collection === 'pages' ? ['where[pathname][equals]'] : [])]);
  for (const key of params.keys()) if (!allowed.has(key) || params.getAll(key).length !== 1) throw new Error('query');
  if ((!global && params.has('sort') && params.get('sort') !== sort) ||
    (params.has(`where[${statusField}][equals]`) && params.get(`where[${statusField}][equals]`) !== 'published')) throw new Error('query');
  // Only the deployment readiness check needs a single-path lookup. Other
  // visitors cannot submit arbitrary predicates or probe read-restricted fields.
  if (params.has('where[pathname][equals]') && params.get('where[pathname][equals]') !== '/') throw new Error('query');
  return { collection, global, sort, home: params.has('where[pathname][equals]'),
    depth: number(params.get('depth'), global ? 1 : 2, 0, 2),
    limit: number(params.get('limit'), 100, 1, 100), page: number(params.get('page'), 1, 1, 100) } as const;
}

function responseHeaders(request: Request): Headers {
  const headers = new Headers({ 'Content-Type': 'application/json; charset=utf-8', 'Cache-Control': 'no-store', Vary: 'Origin', 'X-Content-Type-Options': 'nosniff' });
  const origin = request.headers.get('origin');
  const allowed = [process.env.CMS_PUBLIC_URL, process.env.SITE_BASE_URL, ...(process.env.CORS_ORIGINS || '').split(',')];
  if (origin && allowed.some(value => value?.trim() === origin)) headers.set('Access-Control-Allow-Origin', origin);
  // Never set Access-Control-Allow-Credentials on this anonymous API.
  return headers;
}

/**
 * Execute an allowlisted published read as an anonymous Local API caller.
 * The HTTP route must check canonical paths, credential-bearing requests and tunnel headers first.
 * Results share a short process cache; incoming credentials never enter Payload or the cache key.
 * Query failures are 400; quota failures 429; backend failures 503 without internal details.
 */
export async function publicRead(request: Request, path: string, load: () => Promise<Payload>): Promise<Response> {
  if (!publicContentPaths.has(path)) return rejection(404);
  let input: ReturnType<typeof query>;
  try { input = query(request, path); } catch { return rejection(400); }
  if (!admitPublicRead(request)) return rejection(429);
  const key = path + JSON.stringify(input);
  try {
    const cached = cache.get(key);
    let body = cached && cached.expires > Date.now() ? cached.body : undefined;
    if (body === undefined) {
      let pending = inFlight.get(key);
      if (!pending) {
        if (inFlight.size >= 10) return rejection(429);
        pending = withReadSlot(async () => {
          const payload = await load();
          // NEVER pass the incoming request/headers/cookies into Local API.
          // Local API otherwise defaults to bypassing access control.
          const options = { overrideAccess: false, user: null, showHiddenFields: false, depth: input.depth, draft: false } as const;
          const value = input.global
            ? await payload.findGlobal({ ...options, slug: path.slice('/api/globals/'.length) as 'header' | 'footer' | 'site-settings' })
            : input.collection === 'pages'
              ? await payload.find({ ...options, collection: 'pages', page: input.page, limit: input.limit, pagination: true,
                sort: input.sort.split(','), where: { _status: { equals: 'published' }, ...(input.home ? { pathname: { equals: '/' } } : {}) } })
              : await payload.find({ ...options, collection: 'case-studies', page: input.page, limit: input.limit, pagination: true,
                sort: input.sort.split(','), where: { status: { equals: 'published' } } });
          const serialized = JSON.stringify(value);
          const bytes = Buffer.byteLength(serialized);
          if (bytes > 4 * 1024 * 1024) throw new Error('public-response-size');
          const old = cache.get(key);
          if (old) { cacheBytes -= old.bytes; cache.delete(key); }
          while (cache.size >= 32 || cacheBytes + bytes > 8 * 1024 * 1024) {
            const first = cache.keys().next().value;
            if (first === undefined) break;
            cacheBytes -= cache.get(first)!.bytes;
            cache.delete(first);
          }
          cache.set(key, { body: serialized, bytes, expires: Date.now() + 5_000 });
          cacheBytes += bytes;
          return serialized;
        });
        inFlight.set(key, pending);
        // Remove both successful and failed in-flight work without an unhandled rejection.
        void pending.then(() => inFlight.delete(key), () => inFlight.delete(key));
      }
      body = await pending;
    }
    return new Response(request.method === 'HEAD' ? null : body, { headers: responseHeaders(request) });
  } catch {
    // Query details, unpublished content and SQL errors must not reach visitors.
    return rejection(503);
  }
}
