# Recover the failed initial AWS creation

For the later `first-launch-v4` run that successfully created a new stack and then failed while building the CMS image, use [CMS-IMAGE-BUILD-RECOVERY.md](CMS-IMAGE-BUILD-RECOVERY.md). Keep that successful base stack in place. The procedure below concerns only the earlier rolled-back instance.

The supplied 2026-11-11 events identify one underlying failure in `RedCloverWebsiteStack`: CloudFront rejected `Content-Security-Policy` under `CustomHeaders` on `SecurityHeadersE66B69D3`. Fourteen other `CREATE_FAILED` events say `Resource creation cancelled`; they followed that failure. The attempt stopped in the base `deployCms=false` deployment, before the CMS image build, migrations or local-content import.

The stack is now `ROLLBACK_COMPLETE`. CloudFormation permits deletion, not an update, in that state. Fixing the source alone cannot resume this failed stack instance. The old `RedCloverInfraStack`, its database/CMS and distribution `E3DJESK0EZ7LRL` are outside this recovery.

## Source corrections

- The project enables `@aws-cdk/core:explicitStackTags`. The previous `Tags.of(stack).add(...)` resource aspect did not set CloudFormation's stack-level Project tag, so the initial recovery guard stopped. The CDK entry point now supplies `tags: { Project: 'red-clover-astro-payload' }` directly in the stack properties. Future deployment, promotion and cutover guards retain their stack-tag requirement. Recovery alone permits the exact untagged failed ARN shown below, only when its four retained logical/physical resource IDs match the supplied event file and all existing state/retention checks pass. It does not add a tag to the failed stack or provide a general untagged-stack override.
- CSP now uses `securityHeadersBehavior.contentSecurityPolicy`. It retains `frame-ancestors 'self' https://payload.redcloversoftware.ca` for this launch and continues to follow the configured CMS hostname. No conflicting X-Frame-Options header is added.
- The pinned CDK CLI rejected `--parameters` on `diff`. The wrapper now uses `diff --method=template` and passes `SiteAliasesEnabled=false` explicitly on **deploy**. Template diffs do not evaluate conditions/parameter values and can conservatively report replacements; the wrapper prints the actual intended alias setting. The unsupported-argument warning was separate from the CSP failure. The ACM deprecation warnings were not the cause and need no dependency upgrade for this fix.
- The failed creation retained a backup vault, two S3 buckets and an ECR repository. CDK's default backup-vault name is deterministic, so recreating the same stack name could collide with that retained vault. The new vault name uses `rc-vault-` plus the new CloudFormation stack instance UUID. It stays stable through updates of that stack and changes if the stack is deleted/recreated. This is a first-launch naming correction; inspect the diff before applying it to any other existing deployment because renaming a vault requires replacement.

Choose a new unused image tag in the commands below; replace `launch-UNIQUE`. Historical tags from earlier logs must not be reused for changed source.

## 1. Overlay the corrected source

Keep the existing project directory, `.env` files, uploaded media, local PostgreSQL volume, successful content export and `.local` backups. Preserve the **entire generated migrations directory**, including its index and snapshot files. This fix requires no new schema migration, dependency installation, local export, CDK bootstrap or SES verification.

## 2. Back up and review removal of the failed stack

From the project root, use the exact failed stack ARN from your supplied status file:

```bash
python3 scripts/aws/deploy.py --profile saas-admin --stack RedCloverWebsiteStack recover-failed-create --stack-id arn:aws:cloudformation:us-east-1:807434077491:stack/RedCloverWebsiteStack/6778bea0-de12-11f1-9f64-12ffd9c5e733
```

This first command makes no AWS changes. It requires the exact stack instance in `ROLLBACK_COMPLETE` and either the current project tag or the narrowly documented missing-tag exception above, then saves the full DNS zone, stack metadata, template, resource inventory and event timeline under `.local/aws-backups/`. For the untagged historical instance, it compares the four retained IDs against the supplied logs and records that ownership evidence in the plan. A conflicting Project tag or different inventory causes a stop. It rejects the old `RedCloverInfraStack` by name. It also refuses any remaining live resource or retained resource other than S3/ECR/Backup storage with an explicit `Retain` deletion policy; in particular it does not proceed with a retained database or an active CMS/site.

Review the printed deletion plan and retained-resource inventory. Then run the exact `recover-failed-create ... --apply` command it prints. Apply repeats the checks/backups, deletes only the identified rolled-back stack and waits for `DELETE_COMPLETE`. It never deletes retained storage through S3, ECR or Backup APIs, and it does not run a DNS cutover. The ARN prevents a stale recovery command from deleting a newly created stack with the same name.

The supplied events record these four retained resource IDs:

| Resource | Physical ID |
| --- | --- |
| Backup vault | `RedCloverWebsiteStackRedCloverBackupVault506F2B12` |
| CMS media bucket | `redcloverwebsitestack-cmsmediabucketa416d380-xlcx9cq7xumh` |
| Site bucket | `redcloverwebsitestack-sitebucket397a1860-um0u6rwe1pds` |
| ECR repository | `redcloverwebsitestack-cmsrepo02aad653-y64ptadypy2c` |

Keep the saved inventory. These resources are not adopted or emptied during recovery. The recreated stack uses new generated bucket/repository names and its unique vault name. Any later removal of these retained resources requires checking their actual contents first and is separate from this deployment recovery.

If deletion was submitted but the waiter was interrupted, wait on this same failed instance before redeploying:

```bash
aws cloudformation wait stack-delete-complete --stack-name arn:aws:cloudformation:us-east-1:807434077491:stack/RedCloverWebsiteStack/6778bea0-de12-11f1-9f64-12ffd9c5e733 --profile saas-admin --region us-east-1
```

If the recovery check reports an unexpected state/resource, keep its backup and share that message rather than bypassing it. No old-stack deletion, force deletion, RDS reset, raw database restore or manual CMS DNS removal is part of this workflow.

## 3. Retry the corrected first launch

After the failed stack deletion completes:

```bash
python3 scripts/aws/deploy.py --profile saas-admin --stack RedCloverWebsiteStack deploy-cms --fresh --keep-stopped --defer-site-aliases --cms-subdomain payload --image-tag launch-UNIQUE
```

The stack name stays `RedCloverWebsiteStack`; its new ARN/UUID will differ. The new CMS stays at `payload.redcloversoftware.ca`, with public apex/www aliases deferred. After deployment/migrations succeed, follow [SEPARATE-CMS-HOSTNAME.md](SEPARATE-CMS-HOSTNAME.md) from step 2: promote the successful local export, configure contact delivery, stage the frontend, then review/apply the public-name cutover.

References: [CDK explicit stack tags](https://docs.aws.amazon.com/cdk/api/v2/docs/aws-cdk-lib.Tags.html), [CloudFront security headers](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/understanding-response-headers-policies.html), [CloudFormation stack states](https://docs.aws.amazon.com/AWSCloudFormation/latest/UserGuide/view-stack-events.html), [CDK diff](https://docs.aws.amazon.com/cdk/v2/guide/ref-cli-cmd-diff.html), [Backup vault naming](https://docs.aws.amazon.com/AWSCloudFormation/latest/TemplateReference/aws-resource-backup-backupvault.html).

This procedure describes a live operation, not a completed action. Review the actual account/stack state and saved plan before applying it; local checks cannot establish current AWS ownership or successful recovery.
