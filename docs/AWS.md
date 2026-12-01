# AWS operations

Use the existing project's `scripts/aws/deploy.py` with an explicit stack and intended AWS CLI profile. The examples use `RedCloverWebsiteStack`, profile `saas-admin`, region `us-east-1`. Confirm these against the actual account. `RedCloverInfraStack` was the unrelated old deployment; a familiar name is not ownership evidence.

## Choose the release lane

| Change | Lane |
| --- | --- |
| Existing manually launched project moving to CI | Run the [read-only plan and GitHub setup](GITHUB-ACTIONS.md) against the live stack. Authorize a workstation upgrade only if the plan calls for one. |
| Published copy/images only | Business Actions `site-only`, or workstation `publish` |
| Application code/schema, unchanged infrastructure fingerprint | Business Actions `full` after checks and migration review |
| CDK source/configuration/infra dependency change | Reviewed workstation `deploy-cms` first; CI cannot deploy infrastructure |
| New empty production target | [First launch](FIRST-LAUNCH.md), not the update procedure below |
| Unfinished alias transfer | Resume its saved [cutover plan](CLOUDFRONT-CUTOVER.md) before ordinary deployment |

The [bootstrap and rollout command](GITHUB-ACTIONS.md) configures the business GitHub repository and OIDC against the running application. The first rollout compares verified CMS and site fingerprints to choose the required work. It can also create a personal upstream with Actions disabled. Run one workstation or GitHub maintenance operation at a time.

## Know what stays live

The source baseline is static S3/CloudFront, one Fargate CMS task (default 256 CPU units/1 GiB; retained `CmsCpu` can select 512), private single-AZ PostgreSQL and no NAT gateway. Cognito/TOTP gates administration separately from Payload login. Disabled MFA closes administration; see [activation/recovery](PAYLOAD-EXTERNAL-SECURITY.md).

A full CMS update stops writers for snapshot/migrations. Static HTML and bundled assets stay available; contact, editing and CMS-hosted images pause. S3 publication updates mutable HTML in place and is not an atomic release slot. Old hashed assets remain for already-open pages.

The deployed state must be checked separately. Existing RDS encryption and runtime database-role separation remain [explicit follow-up work](SECURITY-REVIEW.md); do not enable encryption by accepting replacement of the populated database.

## Prepare an existing-stack release

1. Preserve private environments, `.local` receipts, uploads, lockfiles, generated types and all migration sources/snapshots. Never seed, promote again or replay the new-stack `deployCms=false` phase.
2. Install the locked dependencies and run relevant [checks](TESTING.md). Generate/review an incremental migration only when schema changes require one; never replace the real baseline or infer applied status from filenames.
3. Confirm the account and retain a full DNS backup outside the checkout:

```bash
aws sso login --profile saas-admin
```

```bash
aws sts get-caller-identity --profile saas-admin
```

```bash
python3 scripts/aws/deploy.py --profile saas-admin backup-dns
```

Omit SSO login if the profile uses another authentication method. Backups contain every zone record plus account/zone metadata under `.local/aws-backups`; the wrapper also takes backups before its mutations. Never share these as ordinary source artifacts.

4. Choose a **new unused image tag**. For infrastructure changes, review the template diff before the maintenance window (replace `release-UNIQUE`):

```bash
(cd infra && RED_CLOVER_STACK_NAME=RedCloverWebsiteStack npx --no-install cdk diff RedCloverWebsiteStack --profile saas-admin --method=template -c manageSiteDns=false -c cmsSubdomain=payload -c deployCms=true -c cmsImageTag=release-UNIQUE -c cmsDesiredCount=0)
```

A template-only diff does not evaluate every parameter condition. Stop on unexpected replacement/removal of RDS, buckets, VPC or distribution, or a hostname/alias ownership change. Local infrastructure operations need the normal reviewed CDK execution role; CloudFormation may remember the narrower role used by a preceding CI release. Do not broaden GitHub's role to repair that mismatch.

## Deploy CMS, then publish HTML

The following changes AWS and can interrupt CMS:

```bash
python3 scripts/aws/deploy.py --profile saas-admin --stack RedCloverWebsiteStack deploy-cms --image-tag release-UNIQUE
```

The wrapper refuses reused image tags, preserves resource identities and CPU/MFA/alias parameters, stops writers, waits for an RDS snapshot, applies the infrastructure update with CMS stopped, runs migrations and checks startup. Keep any other database writers stopped too. It never automatically reverses database changes or starts old code against an uncertain schema.

The **first** media-versioning enablement waits up to 15 minutes before writers resume. Keep `.local/media-versioning-<bucket>.json` so retries retain the interval. If that receipt is lost, keep CMS stopped for a fresh full interval rather than assuming propagation completed.

For ordinary updates omit `--fresh`, `--defer-site-aliases`, `--upgrade-content`, seeding and promotion. Those belong to specific older/new-target procedures. If the production identity gate has not been activated, complete [Cognito enrollment/activation](PAYLOAD-EXTERNAL-SECURITY.md).

```bash
python3 scripts/aws/deploy.py --profile saas-admin --stack RedCloverWebsiteStack check-contact
```

```bash
python3 scripts/aws/deploy.py --profile saas-admin --stack RedCloverWebsiteStack publish
```

Publishing checks contact configuration and a published Home, builds with `CMS_REQUIRED=true`, verifies the form's production endpoint, uploads HTML/assets, waits for CloudFront and reconciles scoped site DNS. The upload is immediately public when the distribution already owns the names. `check-contact` sends no email; confirm one deliberate enquiry's inbox receipt separately.

## Google configuration and this rollout

Complete [reCAPTCHA setup](RECAPTCHA.md) before deploying this release: a public
site key, project ID and private restricted API key are required for production
contact delivery. The private key is an existing plaintext Secrets Manager
secret in the CMS account/region; pass its ARN, never its value. The wrapper
checks secret metadata and current-version availability without reading it.

To enable the curated analytics container at the same time, create/configure it
using [Analytics](ANALYTICS.md), then pass both public IDs:

```bash
python3 scripts/aws/deploy.py --profile saas-admin --stack RedCloverWebsiteStack deploy-cms --image-tag google-UNIQUE --recaptcha-project-id GOOGLE_PROJECT_ID --recaptcha-site-key SITE_KEY --recaptcha-api-key-secret-arn SECRET_ARN --recaptcha-min-score 0.5 --gtm-id GTM-CONTAINER --ga4-id G-MEASUREMENT
```

The stack retains these values when flags are omitted on future releases. To
disable optional analytics, explicitly pass both `--gtm-id '' --ga4-id ''`, then
publish the site. Missing/partial CAPTCHA settings cannot start production;
`--keep-stopped` permits preparation while CMS remains stopped, not a bypass.

Workstation and CI publication take public keys/IDs from the selected stack's
outputs, not ambient `PUBLIC_*` overrides. CI checks those against the retained
parameters before mutations. It never receives the verifier API key. The ECS
execution role may retrieve only the named secret; update/restart the task after
secret rotation. CloudFormation parameter values/outputs contain public IDs and
the ARN only.

This release changes infrastructure, CSP and canonical redirects, so apply the
reviewed local CDK update before an application-only CI release. Publish the new
Astro form immediately after CMS readiness: old HTML has no CAPTCHA token and
will be refused. `/privacy`, analytics consent and metadata changes appear only
after that static publication. Follow [SEO release checks](SEO.md) afterward.

## DNS and SES boundaries

The existing zone ID is `Z04275671DBKK3Z387X6L`. CDK uses `manageSiteDns=false`; the wrapper's site-address cutover changes only apex/www **A and AAAA**. Existing MX, SPF, DMARC and unrelated records stay intact. CMS certificate/hostname records are separate managed resources. Existing `CmsUrl` determines the hostname on later operations; the wrapper does not rename it.

```bash
python3 scripts/aws/deploy.py --profile saas-admin setup-email
```

```bash
python3 scripts/aws/deploy.py --profile saas-admin email-status
```

`setup-email` creates/reuses the SES domain identity and adds missing Easy DKIM CNAMEs after a full-zone backup. Conflicting selectors stop it; custom/BYODKIM needs review. Receiving MX records need no change. In the SES sandbox, verify the intended recipient or request production access separately. See [Contact form](CONTACT-FORM.md).

`site-dns` is plan-only unless `--apply` is passed. It saves an exact change/rollback batch and repeats fresh checks on apply. Never replay a full-zone backup as blanket UPSERT. Use the rollback from the exact applied run; unrelated DNS may have changed since. DNS rollback does not restore old S3 files or reverse CloudFront alias association.

An alias conflict is a separate [cutover](CLOUDFRONT-CUTOVER.md), not permission to detach the old alias. Alias transfer itself changes live routing before DNS. A partial transfer must resume its original plan. Missing TXT proof has a [specific repair](ALIAS-TXT-RECOVERY.md); stale CMS DNS has its own [plan/apply flow](CMS-DNS-RECOVERY.md).

## Recover without compounding a failure

| Failure | Next action |
| --- | --- |
| Image build after base creation | Keep the successful stack; fix source and resume with [image build recovery](CMS-IMAGE-BUILD-RECOVERY.md) |
| Migration or contact readiness | Keep writers stopped; inspect exact task logs, migration ledger and snapshot before a forward fix |
| AWS waiter timeout | Inspect the existing resource/task first; it may still be progressing |
| Static build after CMS update | CMS/schema already advanced; fix content/source and republish site-only |
| Partial S3 upload/invalidation | Rerun publication after fixing the cause; mutable HTML may be mixed until it converges |
| Initial `ROLLBACK_COMPLETE` | Only the reviewed exact-ARN [failed-create recovery](FAILED-CREATE-RECOVERY.md) applies |

A database restore creates a separate instance and needs a reviewed connection/IaC cutover. Keep old images, snapshots and migration history until recovery is proven. Manual snapshots and tagged images accumulate storage costs; retirement is deliberate, never an automatic recovery step. Use [security evidence](SECURITY-EVIDENCE.md) for metadata, not a production deployment just to obtain diagnostics.
