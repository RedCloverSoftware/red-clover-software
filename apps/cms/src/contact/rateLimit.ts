import { createHash, createHmac } from 'node:crypto';
import { isIP } from 'node:net';
import type { Payload } from 'payload';

let nextCleanup = 0;

/** Actual ALB-appended peer for the CAPTCHA assessment only; never log or persist it. */
export function trustedClientIp(request: Request): string | undefined {
  if (process.env.CONTACT_TRUST_ALB !== 'true') return undefined;
  const last = request.headers.get('x-forwarded-for')?.split(',').at(-1)?.trim();
  if (!last) return undefined;
  const bracketed = /^\[([^\]]+)\](?::\d{1,5})?$/.exec(last);
  const ipv4Port = /^(\d+\.\d+\.\d+\.\d+):\d{1,5}$/.exec(last);
  const ip = bracketed?.[1] || ipv4Port?.[1] || last;
  return isIP(ip) ? ip : undefined;
}

/**
 * Derive a privacy-preserving rate key from the ALB-appended peer address.
 * Requires an ALB-only ECS ingress path; a client-supplied leftmost XFF is untrusted.
 * IPv4-mapped IPv6 shares the IPv4 budget; ordinary IPv6 shares a /64 budget.
 * Returns undefined when production proxy identity cannot be trusted.
 */
export function clientKey(request: Request): string | undefined {
  // Only valid when the ECS security group admits the ALB and nothing else.
  // ALB append mode puts the genuine peer at the RIGHT edge of this header.
  let address = 'local-client';
  if (process.env.CONTACT_TRUST_ALB === 'true') {
    const ip = trustedClientIp(request);
    if (!ip) return undefined;
    const family = isIP(ip);
    if (!family) return undefined;
    address = ip;
    if (family === 6) {
      // URL canonicalization also converts IPv4-mapped dotted forms to hex.
      const canonical = new URL(`http://[${ip}]/`).hostname.slice(1, -1);
      const [left, right] = canonical.split('::');
      const start = left ? left.split(':') : [];
      const end = right ? right.split(':') : [];
      const words = right !== undefined ? [...start, ...Array(8 - start.length - end.length).fill('0'), ...end] : start;
      const expanded = words.map(word => Number.parseInt(word, 16));
      if (expanded.slice(0, 5).every(word => word === 0) && expanded[5] === 65535) {
        address = `${expanded[6] >> 8}.${expanded[6] & 255}.${expanded[7] >> 8}.${expanded[7] & 255}`;
      } else {
        // Privacy addresses within a /64 must not each get a new allowance.
        address = `${expanded.slice(0, 4).map(word => word.toString(16)).join(':')}::/64`;
      }
    }
  } else if (process.env.NODE_ENV === 'production') {
    // A deployment that loses its trusted proxy configuration fails closed.
    return undefined;
  }
  return createHmac('sha256', process.env.PAYLOAD_SECRET || 'local-contact-rate-key').update(address).digest('hex');
}

// Cheap bounded admission before body parsing or any database operation.
// This is per process and resets on restart; PostgreSQL below remains the
// authoritative, shared delivery budget. Distributed floods need edge controls.
const admissionClients = new Map<string, number>();
let admissionWindow = -1;
let admissionCount = 0;
let activeRequests = 0;
/** Reserve a process-local parsing slot; always call the idempotent release in finally. */
export function beginContactRequest(request: Request): (() => void) | undefined {
  const key = clientKey(request);
  if (!key) return undefined;
  const window = Math.floor(Date.now() / 60_000);
  if (window !== admissionWindow) {
    admissionWindow = window;
    admissionCount = 0;
    admissionClients.clear();
  }
  const count = admissionClients.get(key) || 0;
  if (activeRequests >= 4 || admissionCount >= 60 || count >= 12 || (!admissionClients.has(key) && admissionClients.size >= 512)) return undefined;
  admissionClients.set(key, count + 1);
  admissionCount++;
  activeRequests++;
  let released = false;
  return () => { if (!released) { released = true; activeRequests--; } };
}

async function reserve(payload: Payload, scope: string, seconds: number, allowance: number, now: number): Promise<boolean> {
  const window = Math.floor(now / (seconds * 1000));
  const bucket = `${scope}:${window}`;
  const expiresAt = new Date((window + 1) * seconds * 1000).toISOString();
  const occupied = await payload.find({ collection: 'contact-rate-limits', where: { bucket: { equals: bucket } }, depth: 0, limit: allowance, overrideAccess: true });
  const keys = new Set(occupied.docs.map(doc => doc.key));
  for (let slot = 0; slot < allowance; slot++) {
    const key = `${bucket}:${slot}`;
    if (keys.has(key)) continue;
    try {
      await payload.create({ collection: 'contact-rate-limits', data: { key, bucket, expiresAt }, overrideAccess: true });
      return true;
    } catch (error) {
      // Only continue for an actual concurrent reservation. A database outage
      // must fail closed, rather than be mistaken for a successful allowance.
      const collision = await payload.find({ collection: 'contact-rate-limits', where: { key: { equals: key } }, depth: 0, limit: 1, overrideAccess: true });
      if (!collision.docs.length) throw error;
    }
  }
  return false;
}

async function cleanExpired(payload: Payload, now: number): Promise<void> {
  if (now < nextCleanup) return;
  nextCleanup = now + 60_000;
  // Bounded work even after a long idle period. Later requests finish cleanup.
  const expired = await payload.find({ collection: 'contact-rate-limits', where: { expiresAt: { less_than: new Date(now).toISOString() } }, depth: 0, limit: 100, overrideAccess: true });
  if (expired.docs.length) await payload.delete({ collection: 'contact-rate-limits', where: { id: { in: expired.docs.map(doc => doc.id) } }, overrideAccess: true });
}

export const CAPTCHA_VERIFICATION_LIMITS = Object.freeze({ client: 6, clientSeconds: 900, hourly: 60, daily: 200 });

/**
 * Reserve provider work separately from delivery, so invalid tokens never consume
 * the scarce send budget. Shared unique rows also bound paid assessments across tasks.
 * Failures consume this allowance; refunds would let an attacker retry indefinitely.
 */
export async function allowCaptchaVerification(payload: Payload, request: Request): Promise<boolean> {
  const now = Date.now();
  const key = clientKey(request);
  if (!key) return false;
  await cleanExpired(payload, now);
  for (const [scope, seconds, allowance] of [['captcha-hour', 3600, CAPTCHA_VERIFICATION_LIMITS.hourly], ['captcha-day', 86400, CAPTCHA_VERIFICATION_LIMITS.daily]] as const) {
    const global = await payload.find({ collection: 'contact-rate-limits', where: { bucket: { equals: `${scope}:${Math.floor(now / (seconds * 1000))}` } }, depth: 0, limit: allowance, overrideAccess: true });
    if (global.docs.length >= allowance) return false;
  }
  if (!await reserve(payload, `captcha-client:${key}`, CAPTCHA_VERIFICATION_LIMITS.clientSeconds, CAPTCHA_VERIFICATION_LIMITS.client, now)) return false;
  if (!await reserve(payload, 'captcha-hour', 3600, CAPTCHA_VERIFICATION_LIMITS.hourly, now)) return false;
  return reserve(payload, 'captcha-day', 86400, CAPTCHA_VERIFICATION_LIMITS.daily, now);
}

/** Claim only after bounded verification admission. Store a digest, never the raw single-use token. */
export async function claimCaptchaToken(payload: Payload, token: string): Promise<boolean> {
  const key = `captcha-token:${createHash('sha256').update(token).digest('hex')}`;
  try {
    await payload.create({ collection: 'contact-rate-limits', overrideAccess: true, data: { key, bucket: 'captcha-tokens', expiresAt: new Date(Date.now() + 130_000).toISOString() } });
    return true;
  } catch (error) {
    const collision = await payload.find({ collection: 'contact-rate-limits', where: { key: { equals: key } }, depth: 0, limit: 1, overrideAccess: true });
    if (collision.docs.length) return false;
    throw error;
  }
}

/**
 * Reserve one delivery attempt using unique rows shared across CMS instances.
 * False means exhausted allowance or missing trusted client identity; DB errors throw.
 * Reservations are deliberately not refunded after SES failure (delivery may have happened).
 */
export async function allowContact(payload: Payload, request: Request): Promise<boolean> {
  const now = Date.now();
  const key = clientKey(request);
  if (!key) return false;
  await cleanExpired(payload, now);
  // Once either global window is full, new IPs cannot keep creating rows.
  // Reservations may conservatively consume an earlier allowance when a later
  // one loses a race. They never exceed any shared delivery allowance.
  for (const [scope, seconds, allowance] of [['all', 3600, 30], ['daily', 86400, 100]] as const) {
    const global = await payload.find({ collection: 'contact-rate-limits', where: { bucket: { equals: `${scope}:${Math.floor(now / (seconds * 1000))}` } }, depth: 0, limit: allowance, overrideAccess: true });
    if (global.docs.length >= allowance) return false;
  }
  if (!await reserve(payload, `client:${key}`, 900, 3, now)) return false;
  if (!await reserve(payload, 'all', 3600, 30, now)) return false;
  return reserve(payload, 'daily', 86400, 100, now);
}
