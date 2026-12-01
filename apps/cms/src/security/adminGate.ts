import { AlbJwtVerifier } from 'aws-jwt-verify';
import { production } from './httpBoundary';

function createVerifier() {
  const albArn = process.env.CMS_ALB_ARN || '';
  const issuer = process.env.CMS_ADMIN_ISSUER || '';
  const clientId = process.env.CMS_ADMIN_CLIENT_ID || '';
  // The key endpoint comes from this deployment's ARN, never a request URL.
  if (!/^arn:aws:elasticloadbalancing:us-east-1:\d{12}:loadbalancer\/app\/[A-Za-z0-9-]+\/[a-f0-9]+$/.test(albArn) ||
    !/^https:\/\/cognito-idp\.us-east-1\.amazonaws\.com\/us-east-1_[A-Za-z0-9]+$/.test(issuer) || !/^[a-z0-9]+$/.test(clientId)) return;
  return AlbJwtVerifier.create({ albArn, issuer, clientId });
}

let verifier: ReturnType<typeof createVerifier>;
// Bound concurrent verification work. AWS's verifier caches public keys and
// verifies signature, signer ARN, issuer, client and expiration (including ALB's header exp).
const pending = new Map<string, Promise<boolean>>();
/**
 * Verify the infrastructure identity gate, not the separate Payload administrator session.
 * Production fails closed unless enabled and pinned to this deployment's ALB/Cognito identities.
 * Call this at every executable admin/REST/server-action boundary, even behind the proxy.
 */
export async function verifiedAdminGate(headers: Headers): Promise<boolean> {
  if (!production) return true; // Local servers are loopback-bound, no AWS gate.
  if (process.env.CMS_ADMIN_GATE_ENABLED !== 'true') return false;
  const token = headers.get('x-amzn-oidc-data');
  if (!token || token.length > 12_000) return false;
  const existing = pending.get(token);
  if (existing) return existing;
  if (pending.size >= 8) return false;
  verifier ??= createVerifier();
  if (!verifier) return false; // Missing infrastructure configuration never opens Payload.
  const activeVerifier = verifier;
  const work = (async () => {
    try {
      const claims = await activeVerifier.verify(token);
      return typeof claims.sub === 'string' && claims.sub.length > 0;
    } catch {
      // Never log the token, claims or verifier's potentially sensitive exception.
      return false;
    }
  })();
  pending.set(token, work);
  try { return await work; } finally { pending.delete(token); }
}
