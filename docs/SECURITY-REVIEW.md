# Security decisions and remaining work

This is the source's threat-boundary reference, not a certification of the running AWS account. Tests exercise application/release contracts; [live evidence](SECURITY-EVIDENCE.md) is needed to establish deployed settings and successful delivery/recovery.

## Implemented boundaries

| Area | Decision and practical limit |
| --- | --- |
| Public site | Static HTML from published content; required builds fail on CMS fetch/route errors. Uploads/contact still depend on CMS availability. |
| Administration | Cognito/TOTP gate plus separate Payload login; disabled gate closes admin. All Payload users are trusted full admins, without a role hierarchy. |
| Public CMS reads | Explicit route/query allowlist, anonymous access-controlled Local API, bounded work/cache. CORS alone is not authorization. |
| Contact | Fixed mail headers, final validation and escaped dynamic HTML with a plain-text alternative. Shared assessment/send quotas, strict reCAPTCHA action/host/age/score checks and hashed replay claims. High-scoring bots/solvers remain possible; Origin alone is not identity. |
| Analytics | Consent-gated GTM/GA4 with a small fixed event contract, no form values/raw URLs and separate email intent versus SES acceptance. Browser analytics is incomplete and not an authoritative lead ledger. |
| Uploads | Authenticated, byte-checked JPEG/PNG/WebP, maximum 10 MiB/16 MP; no animation/remote upload. Existing files remain public and are not retroactively scrubbed. |
| Production configuration | Required real secret/origins/DB settings; verified database TLS, no connection-string TLS overrides; bounded pool and statement timeout. |
| Runtime | Non-root container; application/dependencies root-owned; runtime package-manager downloads disabled. Privileged maintenance source remains for controlled tasks. |
| Release | Explicit ownership/account checks, immutable image tags, stopped writers and snapshots before migration; no automatic database rollback. |
| Storage/network | ALB-only task ingress, private database/S3, scoped task permissions, versioned media and retained recovery data. Runtime DB privileges remain a known exception below. |

The [HTTP boundary](PAYLOAD-EXTERNAL-SECURITY.md), [contact guide](CONTACT-FORM.md), [administrator guide](PAYLOAD-ADMIN-WORKFLOWS.md) and [AWS procedure](AWS.md) own the detailed contracts. Version pins belong in manifests/lockfiles. Audit the resolved graph and deployed image; a configured scan is not a passed scan.

## Unresolved work

| Work | Why it is separate |
| --- | --- |
| Encrypt existing RDS | Prior owner evidence reported private but unencrypted RDS. Flipping the resource property can replace populated storage. Plan stopped writers → final snapshot → encrypted copy → separate private restore → validation → reviewed connection/IaC cutover. Preserve rollback data and reconcile later writes. |
| Split runtime and migration DB roles | The task still receives the existing administrator credential. Obtain [ownership/grant metadata](SECURITY-FOLLOWUP.md) before designing restricted CRUD and maintenance roles; guessed grants can break runtime or migrations. |
| Confirm gate enrollment/deployed protections | Source does not prove Cognito activation, deployed image, lockfile resolution or live listener/IAM state. Use metadata plus the actual browser flow. |
| Monitoring, budget and restore exercise | No alarm subscriptions, budget notifications, WAF or completed restore drill are established by these sources. Add against measured need and the intended operator account. |
| Stricter CSP | Existing inline scripts/structured data/styles retain `unsafe-inline`; frame/base/object controls do not constitute a strict nonce/hash policy. |
| Existing asset review | Withheld names do not hide screenshots/filenames. Public files remain public even if only a draft references them. |

Do not treat throttling as a network flood defense or hard AWS budget cap. Fixed quota windows can burst; cache entries can briefly survive unpublish. A compromised CMS task can use its permitted SES/DB powers independently of the public handler.

## Availability and cost choices

The default is one 0.25-vCPU/1-GiB task, single-AZ db.t4g.micro/20 GiB and no NAT gateway. Retained `CmsCpu` permits 0.5 vCPU if observed startup/upload/migration behavior needs it. CloudFront Price Class 100 limits edge locations, not visitor countries. Single task/single-AZ accepts maintenance downtime in exchange for lower cost.

ALB, RDS and public IPv4 still impose an idle cost floor. Snapshots, tagged images and historical media consume storage until deliberately retired. Stopping today's CMS breaks contact and its media origin. Moving contact/media away from CMS or changing the database/host platform is a separate architecture migration, not a transparent cost tweak.

## Historical evidence boundary

The supplied earlier reports described `first-launch-v5`, completed alias cutover and an unencrypted database. Later hardening source added new behavior, but those reports do not prove it was deployed. Preserve exact dated observations when collecting fresh evidence; do not combine old logs and current source into a claim of current production safety.
