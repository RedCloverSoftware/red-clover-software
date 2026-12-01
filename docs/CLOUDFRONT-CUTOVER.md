# Move apex/www from the unrelated CloudFront site

If `AssociateAlias` stopped with **Invalid or missing alias DNS TXT records**, use [ALIAS-TXT-RECOVERY.md](ALIAS-TXT-RECOVERY.md) and retry the original saved plan with the updated local wrapper. This repair needs no CMS rebuild or content import.

Use this branch when first launch stops with **Another CloudFront distribution owns apex/www**. That check occurs after a full DNS backup and before stack deployment or DNS writes. The conflicting standard distribution was found through the selected AWS account's inventory; the old site does not need to use this codebase. Route 53 address records and CloudFront alternate-domain ownership are separate.

This workflow supports existing standard distributions in the **same AWS account**. It moves only `redcloversoftware.ca` and `www.redcloversoftware.ca`. Cross-account owners, distribution tenants, missing exact owners, or unexpected ownership changes stop for review. It neither deletes nor disables the old distribution, origin, buckets, stacks, or hosted zone.

Choose a new unused image tag in the commands below; replace `launch-UNIQUE`. Historical tags from earlier logs must not be reused for changed source.

## 1. Preserve local content and identify the current owner

Overlay the latest source into the existing project. Keep your `.env` files, uploads, generated migrations and `.local` content export/backups. No new dependency installation or schema regeneration is required solely for this alias change.

```bash
python3 scripts/aws/deploy.py --stack RedCloverWebsiteStack site-aliases
```

This read-only command prints the AWS account and matching distribution IDs, CloudFront endpoints, comments and aliases. The profile defaults to `saas-admin`. Check the account and retain the old site for recovery.

## 2. Deploy the new target without claiming the public names

```bash
python3 scripts/aws/deploy.py --stack RedCloverWebsiteStack deploy-cms --fresh --keep-stopped --defer-site-aliases --cms-subdomain payload --image-tag launch-UNIQUE
```

The new target has the ACM certificate covering both public names, but its CloudFront alias list is empty. The `SiteAliasesEnabled=false` CloudFormation parameter is preserved on later CMS deployments and when `promote-local` starts CMS. The flag refuses to detach names from an existing live stack.

The old CloudFront aliases and apex/www address records remain unchanged. The confirmed old stack also owns `cms.redcloversoftware.ca`, so the new stack uses `payload.redcloversoftware.ca` instead. Provisioning creates only its new CMS address and necessary certificate-validation records; mail and old CMS DNS remain intact. The chosen hostname is retained through `CmsUrl`, including when content promotion starts CMS. An occupied proposed hostname causes a stop before provisioning. See [SEPARATE-CMS-HOSTNAME.md](SEPARATE-CMS-HOSTNAME.md); the old CMS record is not stale and must not be released.

Continue [FIRST-LAUNCH.md](FIRST-LAUNCH.md) steps 5–6: promote your successful local export using its exact directory, sign in to production Payload, review the content, and enable/check private Contact Settings. No initial seed is needed.

## 3. Build and review the staged frontend

```bash
python3 scripts/aws/deploy.py --stack RedCloverWebsiteStack publish --stage-only
```

This runs contact readiness checks, builds from production CMS, verifies a rendered contact form targets that CMS, uploads to the new site's bucket, and invalidates that distribution. It changes no CloudFront aliases or DNS records. It refuses stage-only mode if the target already serves either public name, since that upload would then affect live traffic.

Review the printed `https://…cloudfront.net/` URL: Home, Case Studies, navigation and uploaded images. Canonical URLs still use the intended public domain. Contact acceptance is configured for the public site origins; do the real submission/delivery check after cutover rather than treating a preview-origin rejection as a delivery failure.

## 4. Review the exact transfer plan

```bash
python3 scripts/aws/deploy.py --stack RedCloverWebsiteStack cutover-site
```

Planning performs remote reads and writes only local backup/plan files. It requires a deployed project-owned target with its issued certificate, nonempty staged Home object, and working HTTPS preview. It saves the entire DNS zone, source/target distribution configurations, target stack/template, DNS change/rollback batches, and `alias-plan.json` in a private timestamped backup directory.

The plan names the account, stack, original owner of each alias, target ID/endpoint, and current apex/www DNS records. Review these and the staged site. The script prints a complete, shell-quoted command pointing to that plan. Its form is:

```bash
python3 scripts/aws/deploy.py --stack RedCloverWebsiteStack cutover-site --plan "/absolute/path/from/the/printed/command/alias-plan.json" --apply
```

Use the actual printed path. Keeping the original plan matters for retries and rollback ownership.

## 5. Apply when ready for live traffic

Run the exact apply command printed in step 4. This is the live cutover, not another preview action. It rechecks the plan/account/owners, target readiness and production contact settings and makes fresh backups before changes.

For aliases still awaiting transfer, the wrapper prepares ownership TXT proof at `_.redcloversoftware.ca` and `_www.redcloversoftware.ca`, pointing to the validated target's CloudFront hostname. The plan displays these separately and saves their change/rollback batches alongside the full-zone backup. Existing TXT values and TTLs are preserved; CNAME/delegation/routing-policy conflicts cause a stop. It waits for Route 53 `INSYNC` and rechecks the records before moving aliases. An old format-1 plan remains usable because the proof names and target are derived from its validated transfer scope. Proof records remain in place after the transfer or any error.

Each alias moves with CloudFront `associate-alias`, waiting for the source and target distributions to deploy. This avoids detaching a name before its replacement is ready. The two names are separate operations: they are not a single atomic pair. **Traffic may switch as each alias transfer propagates, even before Route 53 changes.** A failure may leave one name on the new site and one on the old site.

After both names belong to the new target, the script updates only `SiteAliasesEnabled=true` using the exact already-deployed CloudFormation template and all other previous parameters. It does not rebuild the CMS image, change the desired task count, or deploy unrelated local infrastructure edits. Automatic rollback is disabled for this small reconciliation update so a failed update does not intentionally revert the alias parameter to its staged value.

Finally, the usual exact DELETE/CREATE Route 53 transaction updates apex/www A/AAAA, preserving MX, SPF, DKIM, DMARC and other unrelated records. New/unexpected site DNS changes cause a stop rather than being overwritten. This `AssociateAlias` workflow supplies TXT proof even for same-account moves after the owner's observed verification rejection; it does not assume same-account ownership bypasses that API check.

Open the public site and submit one deliberate contact enquiry. Confirm receipt in the configured inbox and the visitor's Reply-To. Subsequent releases use normal `publish`; do not repeat `promote-local`.

## Failure recovery and old-site ownership

Keep the original `alias-plan.json` and all backup folders. If an API call or waiter times out, inspect the printed distribution/stack operations and let them settle. Rerun the **same** apply command to continue: aliases already on the target are retained; aliases still on their originally approved source are moved. A different owner or changed site DNS requires review. If the CloudFormation reconciliation is `UPDATE_FAILED` or another failed state, resolve that operation first; do not run a blind rollback that could remove already-transferred names. The script does not perform an automatic reverse cutover.

For a deliberate rollback, first confirm the old origin/content/certificate are still usable. The original plan identifies the original source for each name; the saved distribution JSON preserves the pre-transfer configuration. Moving an alias back uses the same CloudFront API with its original owner as the target, followed by only the saved website DNS rollback batch where applicable. Example structure (use the actual original source ID):

```bash
aws cloudfront associate-alias --target-distribution-id ORIGINAL_SOURCE_ID --alias redcloversoftware.ca --profile saas-admin --region us-east-1
```

Rollback also needs ownership TXT proof for the original distribution as destination, reconciliation of the new stack's alias parameter and the old site's IaC. Do not replay an entire zone backup or delete a stack as a rollback shortcut. Preserve mail changes that may have happened since the backup. Ask for a concrete rollback sequence based on the receipts if cutover is only partially complete.

After successful launch, remove these two names from the old project's infrastructure configuration before any future redeployment of that old project. The alias API updates CloudFront, not the old project's source/template. Retain its resources until the new site and email delivery have been confirmed; deleting the old stack is outside this workflow.

## AWS references and verification

- [Set up the target distribution](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/alternate-domain-names-move-create-target.html)
- [Move an alternate domain name](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/alternate-domain-names-move-options.html)
- [AssociateAlias CLI](https://docs.aws.amazon.com/cli/latest/reference/cloudfront/associate-alias.html)

This procedure describes a live operation, not a completed action. Review the actual account/stack state and saved plan before applying it; local checks cannot establish current AWS ownership or successful recovery.
