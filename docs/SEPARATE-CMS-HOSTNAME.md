# Continue first launch beside the existing CMS

**If the new stack is in `ROLLBACK_COMPLETE` after the reported CloudFront CSP failure:** first follow [FAILED-CREATE-RECOVERY.md](FAILED-CREATE-RECOVERY.md). Overlay the corrected source, review/apply removal of only that failed stack instance, and retry with the corrected infrastructure before continuing below. Do not rename or delete the old live stack.

The AWS inventory supplied on 2026-11-11 establishes that `RedCloverInfraStack` owns the existing CMS load balancer, its `cms.redcloversoftware.ca` A record, RDS database, ECR repository, ECS service, and public CloudFront distribution `E3DJESK0EZ7LRL`. That stack was created in May and last updated in June. It has no current project tag or outputs. Its CMS address is not stale; the earlier exact-name lookup missed uppercase characters in the ELB DNS name.

Keep the new deployment separate as requested. Do not use `release-stale-cms-dns`, delete the old stack, add a project tag to adopt it, or point the new first-launch importer at its database. Deploy `RedCloverWebsiteStack` using the separate CMS hostname `payload.redcloversoftware.ca`. This is the new production CMS hostname, including after the public-site cutover; no later rename to `cms` is required.

Choose a new unused image tag in the commands below; replace `launch-UNIQUE`. Historical tags from earlier logs must not be reused for changed source.

## 1. Overlay source and deploy the new CMS

Keep your existing checkout, `.env` files, local uploads, database volume, generated migrations, successful content export and `.local` backups. This update changes deployment configuration and import URL handling only. It needs no new dependency installation, schema migration generation, export, CDK bootstrap or SES verification if those earlier steps are complete. Keep your generated migration chain in the image.

From the project root:

```bash
python3 scripts/aws/deploy.py --stack RedCloverWebsiteStack deploy-cms --fresh --keep-stopped --defer-site-aliases --cms-subdomain payload --image-tag launch-UNIQUE
```

The script backs up the full DNS zone and refuses the new hostname if any record already occupies it outside this stack. `payload` is a proposed available label; its availability is checked against the real zone on your workstation. If occupied, select another unused single DNS label for this still-new stack. An existing stack's CMS hostname cannot be changed with this flag.

CDK creates the new CMS certificate, `payload` A record and necessary certificate-validation records. Its new RDS, service and uploads bucket remain separate from the old stack. The CMS stays stopped after migrations, ready for import. Apex/www stay on the old distribution until the explicit cutover below. Proton Mail records and the old CMS address remain unchanged.

`CmsUrl` is saved as a CloudFormation output. The deployment wrapper reads it on every later invocation and passes the matching `cmsSubdomain` context to CDK. Later commands therefore need only the same `--stack`; the hostname is not a workstation-only setting. The stored alias parameter also remains deferred. Use `deploy.py` for subsequent deployments: direct `npx cdk` calls that omit this context can synthesize the legacy `cms` hostname.

## 2. Import the already-exported local content

Use the exact directory printed by your successful export. Do not automatically choose the newest directory or assume `.local/content-export` is complete: previous failed attempts can leave partial folders. Replace the example path below, keeping its quotes:

```bash
python3 scripts/aws/deploy.py --profile saas-admin --stack RedCloverWebsiteStack promote-local --export-dir "/absolute/path/to/your/successful-content-export" --keep-stopped
```

If `content.json` is missing, use [FIRST-LAUNCH.md, step 5](FIRST-LAUNCH.md#5-promote-your-local-export-and-create-the-production-admin) to create a fresh export and preserve its exact path in one shell variable. The successful AWS deployment and migration do not need repeating.

This creates a fresh production administrator and imports into the new empty database while the CMS service stays stopped. The importer derives local CMS link and uploaded-media replacements from its deployed `CMS_PUBLIC_URL`, so media links use `https://payload.redcloversoftware.ca`. Published content and saved drafts retain their existing separation; private Contact Settings are imported with acceptance disabled for review. Start only a reviewed current image; see [Post-import continuation](POST-IMPORT-LAUNCH.md). Once that image is ready, `deploy-cms` with a new image tag and without `--keep-stopped` starts the service after migrations, retaining the imported database. Keep the production credentials from this import and then continue below. Without the new promotion flag, the previous automatic-start behavior remains available. See [FIRST-LAUNCH.md](FIRST-LAUNCH.md) for transaction/retry details.

## 3. Review the new CMS and contact settings

Activate/enroll the [Cognito/TOTP gate](PAYLOAD-EXTERNAL-SECURITY.md), then open **https://payload.redcloversoftware.ca/admin** with the Payload administrator created during promotion. Disabled MFA closes administration. Check pages, case studies, saved drafts and uploaded images. In **Administration → Contact Settings**, confirm the receiving admin inbox and verified sender address, then enable submissions. The sender stays under `redcloversoftware.ca`; changing the CMS host does not require a new SES identity or Proton Mail changes.

```bash
python3 scripts/aws/deploy.py --stack RedCloverWebsiteStack check-contact
```

This checks configuration and SES eligibility without sending an email.

## 4. Stage the new site, then cut over apex/www

```bash
python3 scripts/aws/deploy.py --stack RedCloverWebsiteStack publish --stage-only
```

The frontend build reads the new stack's `CmsUrl`; its content fetches, public media links, contact form action, preview origin and preview framing policy use the selected hostname. Review the printed CloudFront preview URL before moving the public names. Contact submissions accept the public website origins; the final inbox check belongs after cutover.

```bash
python3 scripts/aws/deploy.py --stack RedCloverWebsiteStack cutover-site
```

Review the saved plan. For the supplied inventory, its source should be `E3DJESK0EZ7LRL` and its target the new stack's distribution. Run the exact apply command it prints when ready to move live traffic. This transfers only apex/www and updates their A/AAAA records, with backups and retry receipts. Alias transfer itself changes live routing before the DNS update. Follow [CLOUDFRONT-CUTOVER.md](CLOUDFRONT-CUTOVER.md) for recovery details.

After launch, visit Home, Case Studies and Contact Us; submit one deliberate enquiry and confirm inbox receipt and Reply-To. The old CMS/resources remain provisioned and can continue accruing charges until you separately retire them. Before any future redeployment of the old stack, reconcile its old site-alias configuration so it cannot reclaim the transferred names. Old-resource retirement is a separate operation; no cleanup is performed here.

This procedure describes a live operation, not a completed action. Review the actual account/stack state and saved plan before applying it; local checks cannot establish current AWS ownership or successful recovery.
