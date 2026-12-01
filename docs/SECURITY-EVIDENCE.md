# Collect useful security evidence

Collect the smallest useful evidence for the question. [Security decisions](SECURITY-REVIEW.md) lists unresolved work; the [private database probe](SECURITY-FOLLOWUP.md) covers object ownership/grants. No deployment is needed merely to collect metadata. Record the actual deployed image and whether alias cutover/MFA activation have completed.

## 1. One read-only AWS evidence ZIP

From the project root, with AWS CLI v2 and your usual authenticated profile:

```bash
python3 scripts/aws/security-probe.py --profile saas-admin --stack RedCloverWebsiteStack --region us-east-1 --metrics
```

Use your actual existing stack/profile if different. The collector requires the expected Project stack tag and scopes resource queries to that stack. It does not use deploy.py, run containers, start scans, change DNS/permissions, send mail or connect to PostgreSQL. Python uses only its standard library; Node packages are not required to run it.

Attach the timestamped ZIP printed under `.local/security-probes/`. It includes:

- RDS encryption, backup/deletion settings, instance size, version and pending modifications.
- ECS service/task configuration, one running-task image/digest sample and secret **references**, never retrieved secret values. A task's Dockerfile USER is not necessarily repeated in its ECS `user` field; an absent field alone does not prove root execution.
- Stack security groups, ALB parsing/TLS settings, bucket privacy/encryption/versioning/lifecycle and CloudFront TLS/security headers.
- Existing ECR vulnerability results for the sampled running image (or the configured image if no task is running), capped at 200 records and explicitly marked if truncated. It never starts a scan. Missing/unsupported scan status is useful evidence, not a clean result.
- Optional seven-day hourly CPU/memory/connection data for CMS and RDS. A new or stopped deployment may have little data; do not interpret missing samples as zero usage or proof that smaller resources will work.
- A few anonymous public GET/HEAD status/header checks; it excludes bodies and cookies. It never posts to the contact endpoint. Draft content is not fetched. Account IDs, hostnames, network CIDRs and resource/secret ARNs remain in the report as infrastructure metadata.

Review the report before attaching. Errors such as AccessDenied or missing scans are recorded and do not require broadening permissions blindly. Attach the partial result. If the CLI profile is expired, renew it through your existing login process. If the collector itself fails, attach its console error; do not run deployments to repair a probe.

## 2. Resolved source context

Attach these from the working checkout, preferably as one reviewed source ZIP:

- `pnpm-lock.yaml` after the intended dependency install, plus current root/CMS/site manifests if you changed them.
- `apps/cms/src/payload-types.ts`.
- The complete `apps/cms/src/migrations/` directory, including TypeScript, index and generated snapshots. Keep the old applied chain, not just the newest migration.
- Any source changes you made after the supplied snapshot, or the whole current source tree if that is easier.

Do not include `.env`, AWS credentials, private keys, database exports, uploads, `.local`, dependencies, build outputs, cookies, mail captures or content-export packages. Inspect migration source and lockfile registry URLs for embedded sensitive values before attaching; custom data migrations can contain real data. The source includes the supplied generated types/migrations; preserve any later local versions. Commit a reviewed lockfile update when dependency manifests change.

## 3. Existing validation output, or these local checks

Send logs you already have; do not repeat a deployment merely to obtain a log. If you have not validated the new source, first follow dependency/type preparation in [SECURITY-RELEASE.md](SECURITY-RELEASE.md). Keep the local environment pointed at local development during generation. Run the following individually; stop to report a prerequisite failure instead of forcing past it.

```bash
mkdir -p .local/security-probes
```

```bash
(node --version && pnpm --version && aws --version) > .local/security-probes/tool-versions.log 2>&1
```

```bash
pnpm audit --json > .local/security-probes/dependency-audit.json 2> .local/security-probes/dependency-audit-stderr.log
```

An audit's nonzero exit can mean findings were returned; attach the JSON and stderr rather than using an automatic fix command.

```bash
pnpm --filter @red-clover/cms typecheck > .local/security-probes/cms-typecheck.log 2>&1
```

```bash
pnpm --filter @red-clover/site typecheck > .local/security-probes/site-typecheck.log 2>&1
```

```bash
npm --prefix infra run build > .local/security-probes/infra-typecheck.log 2>&1
```

The following builds a **local** image using the Dockerfile's isolated build settings. It does not push to ECR, deploy, run the image or migrate a database. It requires your preserved workspace lockfile and generated types/migrations. Use this instead of a raw `pnpm build:cms` with an HTTP development `.env`, which the new production-config checks deliberately reject.

```bash
docker build --pull --progress=plain -f Dockerfile.cms -t red-clover-security-review:local . > .local/security-probes/cms-image-build.log 2>&1
```

For a frontend build against the current public, published CMS content (adjust the CMS hostname if your stack differs):

```bash
CMS_URL=https://payload.redcloversoftware.ca PUBLIC_CMS_URL=https://payload.redcloversoftware.ca CMS_REQUIRED=true PUBLIC_SITE_URL=https://redcloversoftware.ca pnpm build:site > .local/security-probes/site-build.log 2>&1
```

This writes local build output only. It does not publish or submit the form. If CMS is intentionally stopped, defer this check or attach its availability error; do not restart a service solely for it. Review logs for secrets or private content before attachment. A failed log is often more useful than another speculative fix.

## 4. Database role separation, when a connection is already available

The AWS collector cannot see PostgreSQL ownership/grants. If you already have an approved administrative connection to the intended RDS database, execute `scripts/aws/security-db-metadata.sql` through that connection and attach its text output. It runs in a read-only transaction with short timeouts and queries role memberships, schema/object owners, ACLs, default grants, extensions and the current connection's TLS status. It does not query password catalogs or application rows.

For an **already-configured** libpq service named `redclover-production`, an example is:

```bash
psql -X --no-password "service=redclover-production" -v ON_ERROR_STOP=1 -P pager=off -f scripts/aws/security-db-metadata.sql > .local/security-probes/database-metadata.txt 2>&1
```

That name is an example, not a service supplied by this repository. Do not put a database password in the command or attach its service/password configuration. If you have no existing connection from your workstation, skip this step and send the AWS ZIP first. Do not make RDS public, open port 5432, enable ECS Exec or create a bastion just to gather this output. We can prepare an appropriately scoped maintenance path after inspecting the real configuration and migration chain.

## 5. Short observations and constraints

Send a few lines covering:

- Is this hardening release deployed? Which image tag, and did CMS migration/startup and Astro publication finish?
- After deployment: admin login/Live Preview, a permitted image upload, a rejected unsupported upload, and one deliberate normal contact message with inbox receipt/Reply-To. Avoid repeated messages, brute-force attempts or load tests. Do not attach a real enquiry or credentials; just report the result.
- Number of CMS administrators, whether they use a stable IP or can use a VPN, and preferred MFA/SSO approach if you have one.
- Desired monthly budget/currency, normal traffic, typical editing/upload workload, and acceptable maintenance downtime/data-loss window. A redacted AWS service-cost breakdown helps identify the actual idle-cost floor.

Start with existing logs and the smallest relevant metadata batch. Live database metadata enables a tailored runtime/migration role split; resource measurements inform sizing and monitoring. A collector script or passing offline regression does not establish live account configuration.
