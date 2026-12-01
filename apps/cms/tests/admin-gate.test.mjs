import assert from 'node:assert/strict';
import { test, mock } from 'node:test';
import { AlbJwtVerifier } from 'aws-jwt-verify';
import { productionEnvironment } from './helpers.mjs';

productionEnvironment();
// Stub only the AWS verification boundary. This suite checks fail-closed policy
// and bounded work, not the library's cryptography or a deployed ALB/Cognito flow.
let verify = async () => ({ sub: 'admin-subject' });
const factory = mock.method(AlbJwtVerifier, 'create', options => ({ async verify(token) { return verify(token, options); } }));
const { verifiedAdminGate } = await import('../src/security/adminGate.ts');
const headers = token => new Headers({ 'x-amzn-oidc-data': token });

test('production fails closed for a disabled gate, absent identity or invalid infrastructure identity', async () => {
  process.env.CMS_ADMIN_GATE_ENABLED = 'false';
  assert.equal(await verifiedAdminGate(headers('token')), false);
  process.env.CMS_ADMIN_GATE_ENABLED = 'true';
  assert.equal(await verifiedAdminGate(new Headers()), false);
  assert.equal(await verifiedAdminGate(headers('x'.repeat(12_001))), false);
  process.env.CMS_ALB_ARN = 'https://attacker.test/key';
  process.env.CMS_ADMIN_ISSUER = 'https://attacker.test';
  process.env.CMS_ADMIN_CLIENT_ID = 'testclient';
  assert.equal(await verifiedAdminGate(headers('token')), false);
  assert.equal(factory.mock.calls.length, 0);
});

test('verification is pinned to configured AWS identities and requires a subject', async () => {
  process.env.CMS_ALB_ARN = 'arn:aws:elasticloadbalancing:us-east-1:123456789012:loadbalancer/app/test-alb/abcdef1234';
  process.env.CMS_ADMIN_ISSUER = 'https://cognito-idp.us-east-1.amazonaws.com/us-east-1_Example';
  process.env.CMS_ADMIN_CLIENT_ID = 'testclient';
  verify = async (_token, options) => {
    assert.deepEqual(options, { albArn: process.env.CMS_ALB_ARN, issuer: process.env.CMS_ADMIN_ISSUER, clientId: process.env.CMS_ADMIN_CLIENT_ID });
    return { sub: 'admin-subject' };
  };
  assert.equal(await verifiedAdminGate(headers('valid')), true);
  for (const result of [{}, { sub: '' }, { sub: 123 }]) { verify = async () => result; assert.equal(await verifiedAdminGate(headers('no-subject')), false); }
  verify = async () => { throw new Error('invalid signature'); };
  assert.equal(await verifiedAdminGate(headers('invalid')), false);
});

test('duplicate identity checks coalesce, excess distinct work is refused, and failures free capacity', async () => {
  const release = [];
  let calls = 0;
  verify = async () => { calls++; return new Promise((resolve, reject) => release.push({ resolve, reject })); };
  const first = verifiedAdminGate(headers('same-token'));
  const duplicate = verifiedAdminGate(headers('same-token'));
  const pending = Array.from({ length: 7 }, (_, i) => verifiedAdminGate(headers(`other-${i}`)));
  assert.equal(await verifiedAdminGate(headers('too-many')), false);
  assert.equal(calls, 8);
  release[0].reject(new Error('verification failed'));
  release.slice(1).forEach(item => item.resolve({ sub: 'subject' }));
  assert.equal(await first, false);
  assert.equal(await duplicate, false);
  assert.deepEqual(await Promise.all(pending), Array(7).fill(true));
  verify = async () => ({ sub: 'recovered' });
  assert.equal(await verifiedAdminGate(headers('new-token')), true);
});
