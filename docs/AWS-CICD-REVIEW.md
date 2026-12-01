# Red Clover AWS CI/CD review

**Historical review of the pre-bootstrap snapshot, 28 November 2026.** The findings below describe the earlier implementation. The [current bootstrap and rollout guide](GITHUB-ACTIONS.md) covers the implemented changes, commands and remaining live checks.

**Keep `AUTO_DEPLOY=false`.** The business fork can run `checks-only` now. The full release path has a missing AWS permission, and several failure paths can leave the single CMS task stopped or publish content that an editor did not approve.

## What is implemented

| Entry point | Behavior in the supplied source |
| --- | --- |
| Business pull request to `main` or manual `checks-only` | `Validate` installs from both lockfiles and runs application, PostgreSQL migration, CDK, browser, audit, type and CMS build checks. It has no production AWS role. |
| Manual `full` on business `main` | Checks the main SHA, assumes an environment-bound OIDC role, pushes an immutable CMS image, updates the existing stack to zero CMS tasks, checks writers, waits for an RDS snapshot, runs migrations and contact checks, restarts the CMS and publishes Astro to S3 and CloudFront. |
| Manual `site-only` on business `main` | Runs validation, discovers the existing stack, starts a one-off contact configuration check and builds and publishes current site source against published CMS content. |
| Push to business `main` | Runs validation. With `AUTO_DEPLOY=true`, the push selects `full`, including for documentation-only changes. The separate weekly audit uses no production AWS role. |

The reference ZIP includes its AWS templates, setup guide and `scripts/github-production.mjs`. Its `.github/workflows` YAML is absent from the supplied copy. The comparison below uses its release code and runbook. Its account identifiers and SaaS-specific infrastructure have no role in the Red Clover setup.

## Findings

### 1. The generated CloudFormation role lacks a read needed for full releases

Red Clover uses the default CDK stack synthesizer. Its normal template includes the SSM-backed `BootstrapVersion` parameter. The release reuses that template and sets `UsePreviousValue` on the parameter. CloudFormation still resolves the current value from Parameter Store. Neither generated role grants `ssm:GetParameters`, so the first `UpdateStack` can be rejected even after checkout, OIDC and the image push succeed. The account's installed template and policies were unavailable for this review.

Read the installed parameter name, then grant the CloudFormation execution role `ssm:GetParameters` on that one parameter ARN in the selected account and region. Regenerate the IAM support template. The standard path is `/cdk-bootstrap/hnb659fds/version`. If `RedCloverGitHubRoles` already exists, compare its `BusinessRepository`, `OidcSubject` and `ApplicationStackId` outputs with the intended target before updating it. An operator can inspect the installed key with this metadata-only command.

```bash
aws cloudformation describe-stacks --profile saas-admin --region us-east-1 --stack-name RedCloverWebsiteStack --query 'Stacks[0].Parameters[?ParameterKey==`BootstrapVersion`].[ParameterValue,ResolvedValue]' --output table --no-cli-pager
```

`infra/bin/infra.ts:8`, `scripts/aws/github-iam-plan.py:57`, `scripts/aws/ci-release.py:27`. [CDK template example](https://docs.aws.amazon.com/cdk/v2/guide/serverless-example.html) · [CloudFormation parameter updates](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/cloudformation-supplied-parameter-types.html) · [SSM read permission](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/dynamic-references-ssm.html)

### 2. Maintenance has gaps on both the workstation and GitHub paths

- **First workstation rollout.** `deploy-cms` scales the ECS service to zero, waits for service stability and takes the snapshot. A standalone import or migration can still be writing. The local `task(..., require_stopped=True)` also checks only the service counters. Reuse the GitHub path's family-wide task inventory before the snapshot and again before migrations. `scripts/aws/deploy.py:391`, `scripts/aws/deploy.py:671`, `scripts/aws/ci-release.py:47`. [ECS service waiter](https://docs.aws.amazon.com/cli/latest/reference/ecs/wait/services-stable.html)
- **GitHub full release.** While the service is stopped, maintenance launches whichever task-definition ARN ECS reports on the service. The published `CmsTaskDefinitionArn` is available, but that equality is only checked before the release and after restart. A stale or changed service revision could run the wrong migration code. Require equality and launch the exact new revision. `scripts/aws/ci-release.py:70`, `scripts/aws/ci-release.py:163`, `scripts/aws/ci_common.py:71`.
- **Task observation.** The first `DescribeTasks` lookup after `RunTask` aborts on a missing result, even though the task can already be running. A full release can exit with the CMS stopped and a migration in flight. Retry transient visibility errors for the same ARN with bounded backoff. Keep the existing no-restart rule for uncertain migration state. `scripts/aws/ci-release.py:75`, `scripts/aws/deploy.py:406`. [ECS consistency guidance](https://docs.aws.amazon.com/AmazonECS/latest/APIReference/API_RunTask.html)

### 3. The publication gate can accept an unpublished Contact page

The release checks for a published Home record and a rendered contact form anywhere in the build. If `/contact-us` is absent from the published CMS collection, the fixed Astro route still renders its starter copy and the section resolver inserts a default form. That form can satisfy the gate. An editor can withdraw the Contact page and still see starter copy at its public URL. Require the intended managed pages in the published dataset and check the form in the actual Contact output. A missing required record should stop the build before S3 writes.

`scripts/aws/ci-release.py:103`, `apps/site/src/pages/contact-us.astro:4`, `apps/site/src/components/ManagedPage.astro:28`, `packages/content/page-sections.mjs:70`.

### 4. Package installation and site compilation run with production privileges

`id-token: write` applies to the entire `production` job. The host-side dependency install can request an identity token before the explicit AWS credential step. Later, `site_build_environment()` copies the release environment, including the temporary AWS credentials, into `pnpm build:site`.

Build the CMS image on a runner without production OIDC and hand the image to the publisher as a verified artifact. After the CMS is ready, give the Astro build the selected public stack values on a runner without release credentials. Put S3 upload and invalidation in the credentialed publishing step. `.github/workflows/ci-cd.yml:120`, `.github/workflows/ci-cd.yml:139`, `scripts/aws/deploy.py:96`, `scripts/aws/ci-release.py:107`. [GitHub OIDC job permissions](https://docs.github.com/en/actions/reference/security/oidc#workflow-permissions-for-the-requesting-the-oidc-token)

### 5. The required PR check can be skipped successfully

`Validate` has a job-level condition on `CICD_ENABLED` and `CICD_REPOSITORY`. An unset gate or an incorrect repository name skips validation. GitHub accepts a conditionally skipped job as a successful required status, so a business PR can merge without the advertised tests. AWS deployment remains gated. With Actions disabled on the personal upstream as documented, make the business repository's required check run and fail visibly on invalid configuration. Verify that the job actually executed before making it a branch rule.

`.github/workflows/ci-cd.yml:34`, `docs/GITHUB-ACTIONS.md:77`. [GitHub required status behavior](https://docs.github.com/en/pull-requests/reference/status-checks)

### 6. The first-rollout guide and reCAPTCHA validation disagree with the runtime

The first `deploy-cms` example in the GitHub guide omits the public site key, Google project ID and Secrets Manager ARN. On a stack that predates those parameters, the wrapper rejects the command before stopping the CMS. Move the setup in `docs/RECAPTCHA.md` ahead of this step and use its three flags on the first rollout. Later releases retain those values. GTM and GA4 are optional.

Python and CDK also accept a minimum score of `0.05`. The CMS requires at least `0.1`. A value that passes the first checks can therefore fail `contact:check` after the service stops and migrations run. Enforce the CMS range during preflight. The documented default `0.5` satisfies all three layers. Confirm the private Contact Settings and SES eligibility before taking an existing CMS down. A freshly imported site needs a separate protected setup path because its contact settings are imported disabled and the normal restart requires them enabled.

`docs/GITHUB-ACTIONS.md:40`, `docs/RECAPTCHA.md:51`, `scripts/aws/deploy.py:57`, `scripts/aws/deploy.py:619`, `infra/lib/infra-stack.ts:86`, `apps/cms/src/contact/recaptcha.ts:31`, `scripts/aws/deploy.py:692`, `apps/cms/src/import-content.ts:116`, `docs/POST-IMPORT-LAUNCH.md:23`.

## Two checks worth taking from the reference

1. **Inspect AWS from the protected GitHub runner before the first write.** The reference's `inspect` operation exits after validating the installed target. Red Clover's local IAM generator does read-only discovery as the workstation operator. Its GitHub choices are `checks-only` without AWS, or modes that write to production. Expose the existing Red Clover `discover()` as an AWS inspection mode that checks the expected role, account, stack identity and bootstrap parameter. A successful inspection establishes authentication and reads. Write permissions still need separate verification. Reference `scripts/github-production.mjs:95`. Red Clover `.github/workflows/ci-cd.yml:10`, `scripts/aws/ci_common.py:42`.
2. **Check the bytes visitors receive.** Red Clover declares publication complete after the CloudFront invalidation. The reference then fetches public URLs and compares them with local artifacts. For Red Clover, compare `/`, `/contact-us`, `/sitemap-index.xml` and one linked `/_astro/` asset with the build after invalidation. Verify that the CMS health endpoint returns its expected JSON. These requests need no real contact submission. Reference `scripts/github-production.mjs:76`. Red Clover `scripts/aws/ci-release.py:116`, `scripts/aws/ci-release.py:177`. [CloudFront invalidation waiter](https://docs.aws.amazon.com/cli/latest/reference/cloudfront/wait/invalidation-completed.html)

## Release selection

Use `site-only` for an editorial refresh from site code compatible with the running CMS. The current guard compares the infrastructure fingerprint. It accepts a newer `main` with changes to CMS or shared code, so a site-only run can publish the new frontend against the old backend. Record the deployed CMS/shared-code revision and require `full` when that contract changes. `.github/workflows/ci-cd.yml:133`, `scripts/aws/ci_common.py:50`, `scripts/aws/ci-release.py:175`.

Checks-only dispatches, site-only dispatches and automatic full releases also share one `production` concurrency group. A later checks-only run can replace a pending full release. Give validation-only runs an independent group and serialize the actual deployments. A documentation-only push currently incurs the normal full-release CMS outage when auto-deploy is enabled. `.github/workflows/ci-cd.yml:22`, `.github/workflows/ci-cd.yml:129`. [GitHub concurrency rules](https://docs.github.com/en/actions/how-tos/write-workflows/choose-when-workflows-run/control-workflow-concurrency)

## What can be enabled now

Enable Actions on the business repository. Set these **repository** variables to `CICD_ENABLED=true`, `CICD_REPOSITORY=<exact business OWNER/REPO>` and `AUTO_DEPLOY=false`. Leave the personal upstream's Actions disabled. From the business checkout, substitute the exact owner/repository and dispatch the AWS-free checks.

```bash
gh workflow run ci-cd.yml --repo BUSINESS_OWNER/REPO --ref main -f mode=checks-only
```

In Actions, open the run and confirm that the steps under **Validate** executed and passed. The intended first production release also needs the already-live, project-owned stack in `us-east-1`, the local infrastructure update, a `production` environment restricted to the `main` branch, exact business-repository OIDC trust, and the four environment variables `AWS_ACCOUNT_ID`, `AWS_STACK_NAME`, `AWS_DEPLOY_ROLE_ARN` and `AWS_CFN_RELEASE_ROLE_ARN`. The account, role bindings, repository settings and live stack were not inspected. [GitHub environment rules](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)

**Review scope.** Source and runbook inspection only. No project builds, tests, workflow dispatches, account changes or live submissions were performed. The supplied `docs/CHANGES.md:29` records earlier isolated checks and explicitly leaves browser execution, builds, Actions and AWS deployment unverified. The accompanying ZIP contains the supplied project files plus this review.
