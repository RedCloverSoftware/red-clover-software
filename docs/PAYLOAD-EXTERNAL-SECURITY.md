# CMS HTTP boundary and administrator gate

Production administration requires two layers: signed ALB/Cognito claims to reach the protected service, then Payload authentication/access rules. Missing/disabled/invalid gate configuration denies administration. **`CmsAdminMfaEnabled=false` closes administration; it is not a bare-login recovery mode.** Local development stays loopback-bound without this AWS gate.

The verifier checks signature, exact ALB ARN, issuer, client and expiration. The Next proxy, protected REST route, admin entries and server actions repeat relevant checks. Unsigned identity headers never authenticate a user; verified ALB claims do not log the user into Payload.

## Anonymous API contract

| Route | Allowed operation |
| --- | --- |
| `/api/pages`, `/api/case-studies` | GET/HEAD published lists; `limit`/`page` 1–100, `depth` 0–2; fixed stable sorts `pathname,id` / `-publishedAt,-id`. Only the published predicate, plus Page `pathname=/` for readiness. |
| `/api/globals/header`, `/api/globals/footer`, `/api/globals/site-settings` | GET/HEAD public globals; only `depth` 0–2, default 1 |
| `/api/media/file/<filename>` | GET/HEAD one bounded JPEG/PNG/WebP filename; no query, traversal, metadata listing or upload |
| `/api/health` | GET/HEAD without query; only `{ "ok": true/false }` |
| `/api/contact` | POST/OPTIONS through its own origin/body/prose/quota controls; incoming login credentials are not consumed |

List defaults are limit 100, page 1, depth 2. Anonymous Local API reads explicitly set `overrideAccess:false`, `user:null`, `draft:false` and drop incoming credentials. Payload's Local API otherwise bypasses access control by default. Credential-bearing content/media requests require the identity gate; they cannot use the anonymous route to fetch drafts.

Public entry points reject method overrides, server-action/framework routing headers, ambiguous paths and read bodies. Protected writes require the CMS Origin; protected responses are private/no-store. GraphQL, dynamic OG, remote image optimization and production HTTP first-user registration are disabled/blocked. Controlled Local API maintenance remains separate.

Public reads use a five-second bounded cache/coalescing, at most two active database reads plus eight queued distinct reads, 32 cached results, 8 MiB serialized cache and 4 MiB/result. Admission is 600 requests/minute/process, including 90 content or 240 file reads/client. Limits reset on restart; the cache can briefly retain a previously published record after unpublish. Health coalesces/caches a minimal published-page query for five seconds. These bounds protect application work, not distributed traffic or billing.

Public CMS images use anonymous CORS. Preview resolves selected image metadata through the authenticated CMS parent action; do not reopen metadata endpoints or broaden admin CSRF. **Known upload URLs are public even for drafts.** Existing unusual filenames/non-raster assets need deliberate review if still referenced.

Implementation: `apps/cms/src/security`, `proxy.ts`, the owned Next routes/actions and `infra/lib/infra-stack.ts`. [Contact form](CONTACT-FORM.md) owns its separate limits; [administrator workflows](PAYLOAD-ADMIN-WORKFLOWS.md) owns accounts, reset mail and full sign-out.

## Deploy before activation

Listener/environment changes require a reviewed [workstation infrastructure release](AWS.md); application-only CI intentionally refuses a changed infrastructure fingerprint. Preserve the existing stack, users, Payload secret, migration history and alias/CPU parameters. Do not seed or repeat first-launch promotion.

Check the deployed `CmsAdminMfaActive` output. If already true, retain it. If false, administration is intentionally closed until activation:

1. Keep independent MFA-protected AWS access open. In the intended stack's us-east-1 Outputs, find `CmsAdminUserPoolId`; create the administrator in that exact Cognito pool with a strong temporary password and suppressed invitation. Self-sign-up remains disabled. The temporary password expires after one day.
2. In CloudFormation use **Update stack → Use existing template**. Change only `CmsAdminMfaEnabled=true`; retain the exact image, desired count, CPU, alias and other parameters.
3. Review the execution role. A previous CI release may leave its narrow ECS-only role attached; this infrastructure change needs the normal reviewed CDK execution role. Do not broaden the GitHub role.
4. Review/apply the change set. Activation changes listener/egress rules **and the task-definition gate environment**, so a brief single-task restart is expected. Database, image and content remain.
5. Open the deployed `CmsUrl` plus `/admin` in a dedicated private session. Complete temporary-password change/TOTP enrollment, preserve authenticator recovery access, then log into the existing Payload account. Verify published reads, media, preview and contact still work.

CDK supplies `CMS_ADMIN_GATE_ENABLED`, `CMS_ALB_ARN`, `CMS_ADMIN_CLIENT_ID` and `CMS_ADMIN_ISSUER`. Do not hand-edit ECS or change `NODE_ENV` to bypass configuration checks. Key-fetch failure also denies administration. Public content/contact do not require a JWT verification call.

For recovery, repair the Cognito identity/factor through independent AWS access. Disabling the gate is an emergency closure. Never delete the pool, open the task port, weaken Payload rules or revert vulnerable source just to regain login. The ALB session lasts 30 minutes; expiry is not a promise of a new TOTP prompt on every visit. Full sign-out is described in [Administrator workflows](PAYLOAD-ADMIN-WORKFLOWS.md).

## Verify without confusing redirects with access

After authorized deployment, the [metadata collector](SECURITY-EVIDENCE.md) records public status/header checks. A few targeted requests can also check the deployed contract without credentials or response bodies:

```bash
curl --globoff --silent --show-error --max-time 15 --output /dev/null --write-out 'published: %{http_code}\n' 'https://payload.redcloversoftware.ca/api/pages?limit=1&depth=0'
```

```bash
curl --globoff --silent --show-error --max-time 15 --output /dev/null --write-out 'unbounded query: %{http_code}\n' 'https://payload.redcloversoftware.ca/api/pages?limit=0'
```

```bash
curl --globoff --silent --show-error --max-time 15 --output /dev/null --write-out 'override: %{http_code}\n' --header 'X-Payload-HTTP-Method-Override: GET' 'https://payload.redcloversoftware.ca/api/pages?limit=1'
```

```bash
curl --silent --show-error --max-time 15 --output /dev/null --write-out 'admin: %{http_code}\n' 'https://payload.redcloversoftware.ca/admin'
```

Expected statuses are 200, 400, 400 and 302 with the gate active (403 for admin when disabled). Use the selected stack's actual hostname. Do not follow redirects or copy an authenticated browser's headers. An ALB login redirect does not prove downstream Payload access controls; separately verify the real two-login browser flow.

Share status failures, exact image tag and redacted logs, never cookies/JWTs/reset links/private settings. Local tests cannot establish live listener/IAM configuration or TOTP enrollment.
