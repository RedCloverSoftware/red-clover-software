import { trustedClientIp } from './rateLimit';

/** Fixed server-side policy. Never accept an action, threshold or verification URL from a form. */
export const RECAPTCHA_ACTION = 'contact_submit';
export const RECAPTCHA_TOKEN_MAX_LENGTH = 16_384;
const RESPONSE_LIMIT = 16 * 1024;
const VERIFY_TIMEOUT_MS = 5000;
const MAX_AGE_MS = 120_000;
const FUTURE_TOLERANCE_MS = 10_000;

export class RecaptchaError extends Error {
  constructor(readonly kind: 'rejected' | 'unavailable') {
    // Deliberately omit the token, Google response, secret, score and IP address.
    super(kind === 'rejected' ? 'Contact verification rejected.' : 'Contact verification unavailable.');
    this.name = 'RecaptchaError';
  }
}

type RequiredConfiguration = { enabled: true; apiKey: string; projectId: string; siteKey: string; hostnames: ReadonlySet<string>; minScore: number };
export type RecaptchaConfiguration = RequiredConfiguration | { enabled: false };

/** Parse deployment configuration without contacting Google or reading any request input. */
export function recaptchaConfiguration(env: NodeJS.ProcessEnv = process.env): RecaptchaConfiguration {
  const mode = env.RECAPTCHA_MODE || 'required';
  if (mode === 'disabled' && env.NODE_ENV !== 'production' && ['disabled', 'capture'].includes(env.CONTACT_DELIVERY_MODE || 'disabled')) return { enabled: false };
  if (mode !== 'required') throw new RecaptchaError('unavailable');
  const apiKey = env.RECAPTCHA_API_KEY || '';
  const siteKey = env.RECAPTCHA_SITE_KEY || '';
  const projectId = env.RECAPTCHA_PROJECT_ID || '';
  if (!/^[A-Za-z0-9_-]{20,200}$/.test(apiKey) || !/^[A-Za-z0-9_-]{20,200}$/.test(siteKey) || !/^[a-z][a-z0-9-]{4,28}[a-z0-9]$/.test(projectId)) throw new RecaptchaError('unavailable');
  const rawScore = env.RECAPTCHA_MIN_SCORE ?? '0.5';
  if (!/^(?:0\.[1-9]\d*|1(?:\.0+)?)$/.test(rawScore)) throw new RecaptchaError('unavailable');
  const minScore = Number(rawScore);
  if (!Number.isFinite(minScore) || minScore < 0.1 || minScore > 1) throw new RecaptchaError('unavailable');
  const rawHosts = (env.RECAPTCHA_ALLOWED_HOSTNAMES || '').split(',').map(host => host.trim());
  if (!rawHosts.length || rawHosts.length > 10 || rawHosts.some(host => !host || host.length > 253 || host !== host.toLowerCase() || !host.split('.').every(label => /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(label)))) throw new RecaptchaError('unavailable');
  if (env.NODE_ENV === 'production' && rawHosts.some(host => host === 'localhost' || /^[\d.]+$/.test(host) || !host.includes('.'))) throw new RecaptchaError('unavailable');
  return { enabled: true, apiKey, projectId, siteKey, hostnames: new Set(rawHosts), minScore };
}

/** A malformed/missing token never earns database or provider work. No trimming or decoding. */
export function validRecaptchaToken(token: unknown): token is string {
  return typeof token === 'string' && token.length >= 20 && token.length <= RECAPTCHA_TOKEN_MAX_LENGTH && !/[\s\p{C}]/u.test(token);
}

async function boundedJSON(response: Response): Promise<unknown> {
  if (!response.ok || !/^application\/json(?:\s*;|$)/i.test(response.headers.get('content-type') || '')) throw new RecaptchaError('unavailable');
  const length = response.headers.get('content-length');
  if (length !== null && (!/^\d+$/.test(length) || Number(length) > RESPONSE_LIMIT)) throw new RecaptchaError('unavailable');
  const reader = response.body?.getReader();
  if (!reader) throw new RecaptchaError('unavailable');
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > RESPONSE_LIMIT) throw new RecaptchaError('unavailable');
      chunks.push(value);
    }
  } finally {
    void reader.cancel().catch(() => {});
    reader.releaseLock();
  }
  const bytes = new Uint8Array(size);
  let offset = 0;
  for (const chunk of chunks) { bytes.set(chunk, offset); offset += chunk.byteLength; }
  return JSON.parse(new TextDecoder('utf-8', { fatal: true }).decode(bytes));
}

/**
 * One bounded verification, without redirects or retries. Google tokens are single-use;
 * callers also claim a hashed token in shared storage before this call to stop replay races.
 * Origin/hostname agreement is an extra binding, not proof that Origin is unforgeable.
 */
export async function verifyRecaptcha(token: string, origin: string, configuration: RequiredConfiguration, request?: Request): Promise<void> {
  if (!validRecaptchaToken(token)) throw new RecaptchaError('rejected');
  let expectedHost: string;
  try {
    const url = new URL(origin);
    if (url.origin !== origin || !configuration.hostnames.has(url.hostname)) throw new Error();
    expectedHost = url.hostname;
  } catch { throw new RecaptchaError('unavailable'); }
  try {
    const userIpAddress = request ? trustedClientIp(request) : undefined;
    const agent = request?.headers.get('user-agent') || '';
    const userAgent = /^[\x20-\x7e]{1,512}$/.test(agent) ? agent : undefined;
    // New integrations use the Cloud assessment API with the score-based web
    // key. Keep the private API credential in a header, never a logged URL.
    const response = await fetch(`https://recaptchaenterprise.googleapis.com/v1/projects/${configuration.projectId}/assessments`, {
      method: 'POST', redirect: 'error', cache: 'no-store',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json', 'X-Goog-Api-Key': configuration.apiKey },
      body: JSON.stringify({ event: { token, siteKey: configuration.siteKey, expectedAction: RECAPTCHA_ACTION, ...(userIpAddress ? { userIpAddress } : {}), ...(userAgent ? { userAgent } : {}) } }),
      signal: AbortSignal.timeout(VERIFY_TIMEOUT_MS),
    });
    const value = await boundedJSON(response);
    if (!value || typeof value !== 'object' || Array.isArray(value)) throw new RecaptchaError('unavailable');
    const result = value as Record<string, unknown>;
    // Reject errors even if a malformed response also carries a passing score.
    // Never accept a legacy SiteVerify response as an assessment.
    if ('error' in result || 'error-codes' in result) throw new RecaptchaError('unavailable');
    const properties = result.tokenProperties;
    const risk = result.riskAnalysis;
    if (!properties || typeof properties !== 'object' || Array.isArray(properties) || !risk || typeof risk !== 'object' || Array.isArray(risk)) throw new RecaptchaError('unavailable');
    const tokenProperties = properties as Record<string, unknown>;
    const score = (risk as Record<string, unknown>).score;
    // A passing numeric score is insufficient if Google says the browser signals
    // failed to collect. Missing means the optional flag was not reported; false
    // means collection did not fail. Refuse unavailable/malformed evidence.
    if (tokenProperties.clientSignalsFailed !== undefined && tokenProperties.clientSignalsFailed !== false) throw new RecaptchaError('unavailable');
    if (tokenProperties.valid !== true || (tokenProperties.invalidReason !== undefined && tokenProperties.invalidReason !== 'INVALID_REASON_UNSPECIFIED') || typeof score !== 'number' || !Number.isFinite(score) || score < configuration.minScore || score > 1 || tokenProperties.action !== RECAPTCHA_ACTION || tokenProperties.hostname !== expectedHost || !configuration.hostnames.has(String(tokenProperties.hostname))) throw new RecaptchaError('rejected');
    if (typeof tokenProperties.createTime !== 'string' || !/^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}:\d{2}(?:\.\d{1,9})?(?:Z|[+-]\d{2}:\d{2})$/.test(tokenProperties.createTime)) throw new RecaptchaError('rejected');
    const timestamp = Date.parse(tokenProperties.createTime);
    const age = Date.now() - timestamp;
    if (!Number.isFinite(timestamp) || age > MAX_AGE_MS || age < -FUTURE_TOLERANCE_MS) throw new RecaptchaError('rejected');
  } catch (error) {
    if (error instanceof RecaptchaError) throw error;
    throw new RecaptchaError('unavailable');
  }
}
