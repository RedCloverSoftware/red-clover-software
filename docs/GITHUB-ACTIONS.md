# Connect the live Red Clover deployment to GitHub Actions

Start here when the public site and CMS already run in AWS. Bootstrap connects a new or existing business repository to the project’s existing CloudFormation stack. The first invocation is a read-only plan. The setup invocation leaves the application serving and keeps automatic push deployment off.

## 1. Prepare the workstation

| Input | Requirement |
| --- | --- |
| Source | Extract the complete project ZIP and enter `red-clover-software`, or use a clean committed Red Clover `main` checkout. The ZIP importer verifies the source inventory. A checkout publishes its existing history. |
| Tools | Python 3.10+, Git, a recent GitHub CLI supporting `gh api --slurp` and environment variables, and AWS CLI v2. A workstation infrastructure upgrade additionally needs Node 22.23.5 or a supported version in `package.json`, npm and Docker with `linux/amd64` support. |
| GitHub | Use a login that can create or administer the business repo, push workflows, and manage Actions, environments, variables and rulesets. The account plan and organization policy must allow these protections and the pinned actions. |
| AWS | Use an authorized profile and an independently known 12-digit account ID. Default target is `RedCloverWebsiteStack` in `us-east-1`. Setup needs application metadata reads and permission to configure GitHub OIDC and its separate IAM support stack. The optional upgrade needs workstation deployment permissions, including preparing, describing and executing application change sets. |
| Existing application | The running service, task revision, ECR repository, database and distribution must be owned by the selected project-tagged stack. Both apex and www must already be live. Individually created console resources need an ownership/import review before this release workflow can manage them. |
| First publication | Publish the CMS Pages `/` and `/contact-us` with a Contact Form section on Contact. Configure the real sender/recipient and verify SES sending, DKIM and sandbox eligibility. Release requires a score-based website key, Google project ID and the reference to its restricted API-key secret. These are release inputs. You can attach an older installation first. [Google setup](RECAPTCHA.md) |

Authenticate with the two accounts you intend to use. Substitute the existing profile or AWS login method for `saas-admin` or SSO if needed.

```bash
gh auth login --hostname github.com --git-protocol https --scopes repo,workflow,read:org
```

```bash
aws sso login --profile saas-admin
```

```bash
aws sts get-caller-identity --profile saas-admin --query '[Account,Arn]' --output table
```

```bash
export BUSINESS_REPO='YOUR_BUSINESS_OWNER/red-clover-software' AWS_ACCOUNT='YOUR_12_DIGIT_ACCOUNT'
```

## 2. Connect the existing application

**Plan.** The script verifies the AWS caller, project ownership, live ECS revision and image, stack-owned database and both distribution aliases. It prints the stack ARN, CMS URL, image and release readiness. For a release-ready stack it also predicts the first rollout from the deployed CMS hash and site marker. The reported image can have a historical tag or digest.

```bash
python3 scripts/aws/bootstrap.py --repository "$BUSINESS_REPO" --account "$AWS_ACCOUNT" --profile saas-admin
```

**Apply setup.** Use the same command with `--apply`. Add `--stack NAME` if the application uses a different stack name. To pin the exact instance across invocations, also add `--stack-id "$APPLICATION_STACK_ARN"` using the verified ARN. The default visibility is private.

```bash
python3 scripts/aws/bootstrap.py --repository "$BUSINESS_REPO" --account "$AWS_ACCOUNT" --profile saas-admin --apply
```

Bootstrap creates or reuses the repository, seeds empty `main`, and verifies any existing `main` matches the reviewed Git tree. Merge a differing tree through the existing repo’s normal process. It sets a read-only workflow token, protects the three production environments for `main`, runs `checks-only`, and applies a pull-request ruleset requiring the GitHub Actions `Validate` check. It preserves stricter protections and existing approvers. The first ruleset permits a sole maintainer. Every bootstrap sets `AUTO_DEPLOY=false`.

| Setup result | What happens in AWS and Actions |
| --- | --- |
| The manual stack predates the CI template | Bootstrap sets up the inspection role and exercises its real OIDC session with `inventory`. The job reads CloudFormation, ECS and CloudFront. It identifies the active revision even if task outputs are missing. The run stops here until you authorize the application update. |
| The live stack meets the CI release contract | Bootstrap configures the release roles, checks database-backed CMS health, and runs `inspect` to exercise all three GitHub role exchanges. You can proceed directly to rollout. |
| The stack, service, revision or distribution fails the identity checks | Bootstrap stops and prints the mismatch. Verify the selected account, region, stack ARN, active revision and alias ownership. A staged site follows the [cutover guide](CLOUDFRONT-CUTOVER.md). |

The separate `RedCloverGitHubRoles` support stack is bound to the full application stack ARN, business repository and immutable GitHub owner/repository IDs. An existing inspector is reused. An older bound support stack can gain an inspector while keeping its other resources. No local Docker build, new reCAPTCHA secret, DNS change or data migration is part of ordinary setup.

For a personal source repository and a business fork, authenticate both CLI logins and use the following variant. It disables Actions on the upstream before its initial push. Both repos share the selected visibility.

```bash
python3 scripts/aws/bootstrap.py --repository "$BUSINESS_REPO" --account "$AWS_ACCOUNT" --github-user BUSINESS_LOGIN --upstream PERSONAL_OWNER/red-clover-software --upstream-user PERSONAL_LOGIN --apply
```

## 3. Roll out from the installed state

If setup reported release readiness, add `--rollout`. It runs inspection and watches the exact workflow run through the jobs selected for this commit.

```bash
python3 scripts/aws/bootstrap.py --repository "$BUSINESS_REPO" --account "$AWS_ACCOUNT" --profile saas-admin --apply --rollout
```

| Live evidence for this commit | First rollout |
| --- | --- |
| CMS source fingerprint differs or the previous image has no recorded source fingerprint | Build an immutable CMS image, stop writers, snapshot RDS, migrate, start the CMS and publish the verified site. A matching image name alone cannot establish source identity. |
| CMS fingerprint matches and the verified S3 site marker is missing or differs | Publish the site from the running CMS. This also handles a previously manual site publication with no marker. |
| Both fingerprints match | Finish after inspection. The Actions summary records `unchanged`. Use `site-only` for editorial changes held in the CMS. |

**If the plan calls for an infrastructure upgrade**, schedule a CMS maintenance window, review the local infrastructure changes and run the following. Omitting `--rollout` performs the authorized upgrade and verifies release access, leaving the first site rollout for later.

```bash
python3 scripts/aws/bootstrap.py --repository "$BUSINESS_REPO" --account "$AWS_ACCOUNT" --profile saas-admin --upgrade-stack --apply --rollout
```

The upgrade verifies the protected GitHub inventory first on an older stack. It uses the reviewed Git tree, installed hostname, supported CPU and admin gate. It reuses retained Google parameters. If an older template lacks them, it checks the stack outputs and active task’s public configuration and secret reference. Operator-supplied options override these values. The API key itself stays in Secrets Manager. If analytics were configured only at a previous manual build, supply both `--gtm-id` and `--ga4-id` to carry those identifiers into future builds.

When required values are missing, supply the two public identifiers and your existing secret ARN. Set the shell variables from your deployment records first. As an alternative to the ARN, `--recaptcha-secret-name red-clover/recaptcha` looks up the existing secret and prompts privately to create it only during an authorized upgrade. `--setup-email` explicitly configures missing SES/DKIM records and waits for verification.

```bash
python3 scripts/aws/bootstrap.py --repository "$BUSINESS_REPO" --account "$AWS_ACCOUNT" --profile saas-admin --recaptcha-site-key "$RECAPTCHA_SITE_KEY" --recaptcha-project-id "$RECAPTCHA_PROJECT_ID" --recaptcha-api-key-secret-arn "$RECAPTCHA_SECRET_ARN" --upgrade-stack --apply --rollout
```

Before stopping writers, the workstation prepares a named CloudFormation change set and checks its exact ARN against the selected stack. A removal or possible replacement of an existing database, bucket, registry, distribution, CMS service, login identity or other protected resource stops the upgrade. A proposal to add a second core application resource also stops for review. The error identifies the change set and logical resource. The upgrade also matches the CMS database host to the exact PostgreSQL instance it will snapshot. On an accepted plan it checks contact readiness, builds a unique image, stops writers, waits for the RDS snapshot, executes the checked plan, migrates, checks contact configuration and verifies the restart. Bootstrap records the built CMS fingerprint, so the subsequent GitHub rollout can publish the site without cycling that CMS again. Static HTML continues to serve during CMS maintenance. Run one workstation or GitHub maintenance operation at a time. [CloudFormation change sets](https://docs.aws.amazon.com/cdk/v2/guide/ref-cli-cmd-deploy.html)

Keep the private `.local/ci-bootstrap/` receipts to resume an interrupted command. The rollout receipt binds the reviewed commit to the observed deployment. If a later manual deployment changes that evidence, bootstrap requests a fresh decision. It checks the actual decision and every required job result before reporting success.

| AWS role | Authority |
| --- | --- |
| Inspection, `production-inspect` | Reads application metadata, the last site-release marker and the exact installed CDK SSM version. Verifies the STS session, application stack and CMS health. |
| CMS deployment, `production` | Pushes the ECR image, updates the selected stack with the designated CloudFormation role, snapshots the project DB and runs tasks in its ECS family/cluster. |
| Site publication, `production-publish` | Reads deployment metadata, publishes to the site bucket and invalidates its distribution. |
| CloudFormation execution | Reads the installed CDK bootstrap parameter, registers the CMS task revision, updates its service and passes its task/execution roles. |

## 4. Verify and operate the release

A successful full run has six successful jobs. `Validate` and `Inspect production` precede `Build CMS image`, `Release CMS`, `Build public site` and `Publish and verify site`. Both builds run without an AWS role or OIDC grant. Deployment jobs use exact same-run artifact IDs and verify SHA-256. Publication checks the actual Contact form and compares live Home, Contact, sitemap and linked Astro asset bytes against the built files. Submit one deliberate enquiry and verify receipt and Reply-To in the intended inbox.

| Mode | Behavior |
| --- | --- |
| PR, `checks-only`, push with auto off | Runs validation, disposable DB migrations, dependency audits, type checks, fixture-backed browser coverage and CMS build. Missing business settings fail the required Validate job. |
| `inventory` | Verifies the existing application using the protected inspection identity. The deployment jobs skip. |
| `inspect` | Checks all three environment-bound STS identities and their read access to the selected application. |
| `site-only` | Builds and publishes current CMS content after checking contact readiness. Refuses a CMS/shared source fingerprint mismatch. Use after editorial changes. |
| `full` | Advances the CMS image and schema, then builds against the healthy CMS and publishes. |
| Manual `auto` or push with auto on | Compares the commit against the deployed CMS inputs and last verified site fingerprint. CMS changes select full. Site/config changes select site-only. A docs-only change with matching deployed fingerprints stops after inspection. |
| Weekly audit | Audits both lockfiles. |

After a successful first release, enable automatic push deployment if wanted. Running bootstrap again restores manual deployment.

```bash
gh variable set AUTO_DEPLOY --repo "$BUSINESS_REPO" --body true
```

```bash
gh workflow run ci-cd.yml --repo "$BUSINESS_REPO" --ref main -f mode=site-only
```

```bash
gh workflow run ci-cd.yml --repo "$BUSINESS_REPO" --ref main -f mode=full
```

## Recovery

| Where it stopped | What to do |
| --- | --- |
| Repository settings or validation | Inspect the printed failure, correct the setting or dependency and rerun bootstrap. After fixing an external configuration issue, rerun the failed checks or inspection with `gh run rerun "$RUN_ID" --repo "$BUSINESS_REPO"`, then resume bootstrap. Merge source corrections through business main. Private repos need a plan that enforces the requested protections. |
| Uncertain dispatch response | Compare the title and SHA from the named receipt with the Actions history. A matching run is reused. Only after confirming that GitHub never created it, remove that one intent receipt and retry. |
| Rollout pending after inventory | The connection succeeded. Use the reported template/configuration reason to plan the workstation upgrade. Reuse the same repo, stack ARN and reviewed source when resuming. |
| Protected resource in a change set | Inspect the named change set and prepare a separate migration for that resource. The rejected change set remains unexecuted. |
| OIDC or IAM | Verify the exact environment, numeric IDs, AWS account, stack ARN and failing operation. Regenerate the support stack after a reviewed resource-identity change. [AWS operations](AWS.md) |
| ECS stop, snapshot, migration or restart | Inspect CloudFormation Events, the named snapshot, exact task ARN and migration ledger before retrying. A timed-out task can still be running. Keep writers stopped until the deployed code and schema are reconciled. [Security release](SECURITY-RELEASE.md) |
| Astro, S3 or CDN | The CMS may already have advanced. Fix the content, build or CDN issue and use site-only if CMS inputs match. S3 updates mutable HTML in place, so a failed upload can be partial. Previous hashed assets are retained. |
| Retention | GitHub release artifacts expire after one day. Review storage costs and keep snapshots and ECR tags for your recovery window. A snapshot restore creates another database instance. |

## Provider references

- [GitHub immutable OIDC subjects](https://docs.github.com/en/actions/reference/security/oidc)
- [Environment protection and plan availability](https://docs.github.com/en/actions/how-tos/deploy/configure-and-manage-deployments/manage-environments)
- [Workflow dispatch and run IDs](https://docs.github.com/en/rest/actions/workflows#create-a-workflow-dispatch-event)
- [CloudFormation SSM-backed parameters](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/cloudformation-supplied-parameter-types.html)
