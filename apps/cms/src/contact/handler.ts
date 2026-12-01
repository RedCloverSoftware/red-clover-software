import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';
import type { Payload } from 'payload';
import { SESv2Client, SendEmailCommand } from '@aws-sdk/client-sesv2';
import { allowCaptchaVerification, allowContact, beginContactRequest, claimCaptchaToken } from './rateLimit';
import { contactEmail, contactProse, contactSourcePath } from './validation';
import { RecaptchaError, recaptchaConfiguration, validRecaptchaToken, verifyRecaptcha } from './recaptcha';
import { renderContactEmail } from './email';

const BODY_LIMIT = 64 * 1024;
const production = process.env.NODE_ENV === 'production';
const success = 'Thanks — your message has been sent. We will reply by email.';
const unavailable = 'The form is temporarily unavailable. Please use the email link on the contact page.';
class FormError extends Error { constructor(public status: number, message: string) { super(message); } }

function configuredOrigin(value: string): string | undefined {
  try {
    const url = new URL(value);
    if (url.username || url.password || url.search || url.hash || url.pathname !== '/') return undefined;
    if (url.protocol !== 'https:' && (production || url.protocol !== 'http:' || !['localhost', '127.0.0.1', '[::1]'].includes(url.hostname))) return undefined;
    return url.origin;
  } catch { return undefined; }
}

function siteOrigin(): string | undefined {
  return configuredOrigin(process.env.SITE_BASE_URL || (production ? '' : 'http://127.0.0.1:4321'));
}

function permittedOrigin(request: Request): string | undefined {
  const origin = request.headers.get('origin');
  if (!origin || configuredOrigin(origin) !== origin) return undefined;
  const allowed = (process.env.CONTACT_ALLOWED_ORIGINS || process.env.SITE_BASE_URL || (production ? '' : 'http://127.0.0.1:4321'))
    .split(',').map(value => configuredOrigin(value.trim())).filter(Boolean);
  if (!production) allowed.push('http://127.0.0.1:4321', 'http://localhost:4321');
  return allowed.includes(origin) ? origin : undefined;
}

function headers(origin?: string): Headers {
  const result = new Headers({
    'Cache-Control': 'no-store', Vary: 'Origin', 'X-Content-Type-Options': 'nosniff',
    'Referrer-Policy': 'no-referrer', 'X-Robots-Tag': 'noindex, nofollow', 'X-Frame-Options': 'DENY',
    'Content-Security-Policy': "default-src 'none'; style-src 'unsafe-inline'; base-uri 'none'; frame-ancestors 'none'; form-action 'none'",
  });
  if (origin) result.set('Access-Control-Allow-Origin', origin);
  return result;
}

function escape(value: string): string {
  return value.replace(/[&<>"']/g, character => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]!);
}

function reply(request: Request, status: number, message: string, origin?: string, source = '/contact-us', deliveryAccepted = false): Response {
  const responseHeaders = headers(origin);
  if (status === 429) responseHeaders.set('Retry-After', '900');
  const ok = status >= 200 && status < 300;
  // Honeypots deliberately look successful, and local capture sends nothing.
  // Conversion tracking must use this server-owned delivery signal, not HTTP 200.
  if (request.headers.get('accept')?.includes('application/json')) return Response.json({ ok, message, deliveryAccepted }, { status, headers: responseHeaders });
  responseHeaders.set('Content-Type', 'text/html; charset=utf-8');
  const backOrigin = origin || siteOrigin();
  const back = backOrigin ? new URL(source, backOrigin).toString() : undefined;
  return new Response(`<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1"><title>${ok ? 'Message received' : 'Message could not be sent'} · Red Clover Software</title><style>body{font:1.125rem/1.6 system-ui,sans-serif;background:#f7f1e8;color:#222;padding:2rem;max-width:42rem;margin:8vh auto}a{color:inherit;text-underline-offset:.2em}a:focus-visible{outline:3px solid;outline-offset:6px}h1{line-height:1.15}p{margin-block:1.5rem}</style></head><body><main><h1>${ok ? 'Message received.' : 'Message could not be sent.'}</h1><p>${escape(message)}</p>${ok ? '' : '<p>Use your browser’s Back button to keep your message and try again.</p>'}${back ? `<a href="${escape(back)}">Return to the website</a>` : ''}</main></body></html>`, { status, headers: responseHeaders });
}

export function contactOptions(request: Request): Response {
  const origin = permittedOrigin(request);
  if (!origin) return new Response(null, { status: 403, headers: headers() });
  const responseHeaders = headers(origin);
  responseHeaders.set('Access-Control-Allow-Methods', 'POST, OPTIONS');
  responseHeaders.set('Access-Control-Allow-Headers', 'Content-Type, Accept');
  responseHeaders.set('Access-Control-Max-Age', '600');
  return new Response(null, { status: 204, headers: responseHeaders });
}

async function readFields(request: Request): Promise<URLSearchParams> {
  if (!/^application\/x-www-form-urlencoded(?:\s*;\s*charset=(?:utf-8|"utf-8"))?$/i.test(request.headers.get('content-type')?.trim() || '') || ![null, 'identity'].includes(request.headers.get('content-encoding'))) throw new FormError(415, 'Use the website contact form to send your message.');
  const length = request.headers.get('content-length');
  if (length !== null && !/^\d+$/.test(length)) throw new FormError(400, 'Use the website contact form to send your message.');
  if (length !== null && Number(length) > BODY_LIMIT) throw new FormError(413, 'Please shorten your message and try again.');
  const reader = request.body?.getReader();
  if (!reader) throw new FormError(400, 'Enter your name, email address and message.');
  const chunks: Uint8Array[] = [];
  let size = 0;
  let timer: ReturnType<typeof setTimeout> | undefined;
  const deadline = new Promise<never>((_, reject) => { timer = setTimeout(() => reject(new FormError(408, 'The request took too long. Please try again.')), 10_000); });
  try {
    for (;;) {
      const { done, value } = await Promise.race([reader.read(), deadline]);
      if (done) break;
      size += value.byteLength;
      if (size > BODY_LIMIT) throw new FormError(413, 'Please shorten your message and try again.');
      chunks.push(value);
    }
  } finally {
    clearTimeout(timer);
    // A stalled underlying stream must not hold the response open after its
    // deadline. Cancellation is best effort and is deliberately not awaited.
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  if (length !== null && Number(length) !== size) throw new FormError(400, 'Use the website contact form to send your message.');
  const fields = new URLSearchParams();
  const allowed = new Set(['name', 'email', 'company', 'message', 'source', 'website', 'recaptchaToken']);
  try {
    const encoded = new TextDecoder('utf-8', { fatal: true }).decode(bytes);
    const pairs = encoded.split('&');
    if (pairs.length > allowed.size) throw new Error('too many fields');
    for (const pair of pairs) {
      const separator = pair.indexOf('=');
      if (separator < 1) throw new Error('invalid field');
      // URLSearchParams itself silently accepts malformed percent escapes and
      // replaces invalid UTF-8. Strict decoding prevents ambiguous payloads.
      const key = decodeURIComponent(pair.slice(0, separator).replace(/\+/g, ' '));
      const value = decodeURIComponent(pair.slice(separator + 1).replace(/\+/g, ' '));
      if (!allowed.has(key) || fields.has(key)) throw new Error('unexpected field');
      fields.append(key, value);
    }
  } catch { throw new FormError(400, 'Use the website contact form to send your message.'); }
  return fields;
}

/**
 * Process the public URL-encoded POST. The route owns HTTP method/header guards.
 * Payload initializes lazily after cheap validation, so invalid forms cannot create DB work.
 * A successful SES response means accepted for delivery, not confirmed inbox arrival.
 */
export async function handleContact(request: Request, loadPayload: () => Promise<Payload>): Promise<Response> {
  const origin = permittedOrigin(request);
  if (!origin) return reply(request, 403, 'Open the contact form on the website to send your message.');
  let source = '/contact-us';
  let release: (() => void) | undefined;
  try {
    release = beginContactRequest(request);
    if (!release) throw new FormError(429, 'The form is busy. Please try later or use the email link on the contact page.');
    const fields = await readFields(request);
    // Hidden metadata remains untrusted; unrecognized paths have a fixed fallback.
    source = contactSourcePath(fields.get('source')) || source;
    // Quietly discard the hidden bot field. It never reaches SES or the DB.
    if ((fields.get('website') || '').trim()) return reply(request, 200, success, origin, source);
    const name = contactProse(fields.get('name') || '', 'name');
    const company = contactProse(fields.get('company') || '', 'company');
    const message = contactProse(fields.get('message') || '', 'message');
    const rawEmail = fields.get('email') || '';
    const email = rawEmail.trim();
    if (/[\x00-\x1f\x7f]/.test(rawEmail) || !contactEmail(email)) throw new FormError(400, 'Please enter a valid email address.');
    if (name === undefined) throw new FormError(400, 'Enter your name in plain text, up to 100 characters.');
    if (company === undefined) throw new FormError(400, 'Enter your company in plain text, up to 150 characters, or leave it empty.');
    if (message === undefined) throw new FormError(400, 'Use plain sentences (20–6,000 characters). Remove code, markup, logs, encoded text and long identifiers, or use the email link instead.');
    const mode = process.env.CONTACT_DELIVERY_MODE || 'disabled';
    if (mode !== 'ses' && !(mode === 'capture' && !production)) throw new FormError(503, unavailable);
    const recaptcha = recaptchaConfiguration();
    const token = fields.get('recaptchaToken') || '';
    if (recaptcha.enabled && !validRecaptchaToken(token)) throw new RecaptchaError('rejected');
    const payload = await loadPayload();
    const settings = await payload.findGlobal({ slug: 'contact-settings', depth: 0, overrideAccess: true });
    if (!settings.enabled || !contactEmail(settings.recipientEmail) || !contactEmail(settings.senderEmail)) throw new FormError(503, unavailable);
    const region = process.env.SES_REGION || process.env.AWS_REGION;
    const senderDomain = process.env.CONTACT_SENDER_DOMAIN;
    if (mode === 'ses' && (!region || (production && !senderDomain) || (senderDomain && settings.senderEmail.split('@')[1].toLowerCase() !== senderDomain.toLowerCase()))) throw new FormError(503, unavailable);
    if (recaptcha.enabled) {
      // Failed challenges must not burn the smaller delivery allowance. These
      // separate shared reservations bound assessment cost across CMS tasks.
      if (!await allowCaptchaVerification(payload, request)) throw new FormError(429, 'The form has received too many attempts. Please try later or use the email link on the contact page.');
      if (!await claimCaptchaToken(payload, token)) throw new RecaptchaError('rejected');
      await verifyRecaptcha(token, origin, recaptcha, request);
    }
    if (!await allowContact(payload, request)) throw new FormError(429, 'The form has received too many messages. Please try later or use the email link on the contact page.');
    const rendered = renderContactEmail({ name, email, company, message, sourcePath: source, siteOrigin: origin });
    if (mode === 'capture') {
      const directory = path.resolve(process.cwd(), '.local/contact-outbox');
      await mkdir(directory, { recursive: true, mode: 0o700 });
      await writeFile(path.join(directory, `${Date.now()}-${randomUUID()}.json`), JSON.stringify({ to: settings.recipientEmail, from: settings.senderEmail, replyTo: rendered.replyTo, subject: 'Website enquiry — Red Clover Software', body: rendered.text, html: rendered.html }, null, 2), { flag: 'wx', mode: 0o600 });
      return reply(request, 200, 'Local preview: your message was captured on this development server. No email was sent.', origin, source);
    }
    // No retries: SendEmail has no idempotency token, so an uncertain network
    // failure must not automatically send a duplicate enquiry.
    const client = new SESv2Client({ region, maxAttempts: 1 });
    try {
      await client.send(new SendEmailCommand({
        FromEmailAddress: settings.senderEmail,
        Destination: { ToAddresses: [settings.recipientEmail] },
        ReplyToAddresses: [rendered.replyTo],
        Content: { Simple: { Subject: { Data: 'Website enquiry — Red Clover Software', Charset: 'UTF-8' }, Body: { Text: { Data: rendered.text, Charset: 'UTF-8' }, Html: { Data: rendered.html, Charset: 'UTF-8' } } } },
      }), { abortSignal: AbortSignal.timeout(10_000) });
    } finally { client.destroy(); }
    return reply(request, 200, success, origin, source, true);
  } catch (error) {
    if (error instanceof FormError) return reply(request, error.status, error.message, origin, source);
    if (error instanceof RecaptchaError) return reply(request, error.kind === 'rejected' ? 403 : 503, error.kind === 'rejected' ? 'We could not verify this submission. Please try again or use the email link on the contact page.' : unavailable, origin, source);
    // Keep bodies, addresses and exception messages out of application logs.
    console.error('Contact delivery failed', { errorType: error instanceof Error ? error.name : 'UnknownError' });
    return reply(request, 503, unavailable, origin, source);
  } finally { release?.(); }
}
