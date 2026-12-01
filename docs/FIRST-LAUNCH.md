# First launch into an empty production target

Use this only to transfer local authored content into a **genuinely empty** separate CMS. A completed import uses [Post-import continuation](POST-IMPORT-LAUNCH.md); a live site uses [AWS operations](AWS.md). Never restore a local dump over populated RDS, seed the destination first, or use first-launch transfer as routine synchronization.

The historical launch used `RedCloverWebsiteStack` and `payload.redcloversoftware.ca` beside the unrelated old `RedCloverInfraStack`. Verify actual ownership before reusing these examples. Keep the chosen stack/hostname consistent; later wrapper commands retain `CmsUrl`. [Separate hostname](SEPARATE-CMS-HOSTNAME.md) covers the original ownership conflict.

## 1. Preserve local data and prepare schema

Keep the existing checkout/Compose project, private environments, uploads, generated types, complete migration history and `.local` backups. Stop local CMS/editor writers.

```bash
docker compose up -d postgres
```

```bash
RC_BACKUP_FILE="../red-clover-before-first-launch-$(date +%Y%m%d-%H%M%S).dump"; (umask 077; set -C; docker compose exec -T postgres pg_dump -U payload -d payload -Fc > "$RC_BACKUP_FILE")
```

Retain uploads separately. Install reviewed locked dependencies through [Local setup](LOCAL.md), including infra tools for deployment. If the local schema needs synchronization:

```bash
CMS_DB_PUSH=true pnpm --filter @red-clover/cms schema:sync
```

Wait for successful **Local CMS schema synchronized**; Next “Ready” alone is insufficient. This command refuses production/non-loopback databases. Stop on destructive proposals instead of accepting a reset. Convert any unconverted legacy Posts/sections through the [guarded local procedure](SECTION-MODULARITY-RELEASE.md) before export.

## 2. Export one exact content snapshot

Keep writers stopped and use a fresh directory. Retain its value for promotion:

```bash
RC_CONTENT_EXPORT_DIR="$PWD/.local/content-export-$(date +%Y%m%d-%H%M%S)" && CMS_DB_PUSH=false CMS_EXPORT_DIR="$RC_CONTENT_EXPORT_DIR" pnpm --filter @red-clover/cms content:export
```

Wait for the successful `Exported ...` message. The export includes `content.json`, local media and separate published/current-draft Page data. It excludes user credentials/history but contains unpublished copy and private contact addresses: keep it private. An existing destination is never overwritten. `EEXIST` is a destination conflict, not a schema failure; keep that folder and choose a new name.

The exporter verifies all local media before creating the export and rejects incomplete legacy conversion. A folder or manifest alone does not prove a complete export. Promotion never guesses the newest folder. If opening a new terminal, assign the exact successful path to `RC_CONTENT_EXPORT_DIR` again.

### Missing local uploads

PostgreSQL stores media records, not image bytes. Recover original files from the prior checkout/backup, or point `CMS_MEDIA_DIR` at their **absolute** directory; this setting is shared by upload serving and export. The exporter requires local on-disk media, not an S3-backed local CMS. Never delete media rows or seed to hide a missing file.

For the supplied Compose database, inspect expected filenames with:

```bash
docker compose exec -T postgres psql -U payload -d payload -c 'SELECT id, filename FROM media ORDER BY id;'
```

One known original can be recovered from source: `red-clover-launch-portfolio-sheet.webp` came from `apps/cms/src/seed-media/portfolio-source.webp` (3375×1218; SHA-256 `437720182ff4f67948564b1b72b7988d9468cebf4ce071c1a1bb11a8b3135885`). Only use it if the record still represents that original, not a custom replacement with the same name:

```bash
mkdir -p apps/cms/media && cp -n apps/cms/src/seed-media/portfolio-source.webp apps/cms/media/red-clover-launch-portfolio-sheet.webp
```

No database record changes, and an existing destination is preserved. Other missing files need their real originals. If using `CMS_MEDIA_DIR`, copy there instead and retain that setting for future dev runs. Export again into a fresh directory after recovery.

## 3. Review migration history and infrastructure preparation

The repository includes the supplied migration chain and snapshots. Preserve it; generate a new incremental migration **only for a real schema delta** against that history. Never generate another `first_launch_transfer` baseline simply because the target database is empty. The new target will execute the reviewed existing chain. Do not run `migrate:fresh` or `migrate:reset` against local authored data.

Authenticate with the intended profile and confirm the account. If that account/region has never been CDK bootstrapped, this is a separate AWS mutation:

```bash
RC_AWS_ACCOUNT_ID="$(aws sts get-caller-identity --profile saas-admin --query Account --output text)" && (cd infra && npx cdk bootstrap "aws://${RC_AWS_ACCOUNT_ID}/us-east-1" --profile saas-admin)
```

Reuse completed [SES identity/DKIM setup](AWS.md); do not recreate receiving-mail records. Review the actual CDK diff, storage/encryption choices and security configuration before creating a new target. Existing-stack preservation choices are not automatically the right defaults for a brand-new database.

## 4. Deploy the new infrastructure and CMS image, keeping CMS stopped

Use a new unused image tag; replace `launch-UNIQUE`. When another distribution owns apex/www, keep aliases deferred:

```bash
python3 scripts/aws/deploy.py --profile saas-admin --stack RedCloverWebsiteStack deploy-cms --fresh --keep-stopped --defer-site-aliases --cms-subdomain payload --image-tag launch-UNIQUE
```

This creates resources only if the stack is absent, builds/pushes the image, runs reviewed migrations and leaves CMS stopped. The selected hostname must be unused outside this stack. Later commands retain it; this flag cannot rename an existing CMS.

The old site keeps its aliases during staging. `SiteAliasesEnabled=false` persists through promotion/later CMS deployments. If initial creation failed, use [exact failed-create recovery](FAILED-CREATE-RECOVERY.md) only for the matching failed state. A successful base followed by Docker failure uses [image build recovery](CMS-IMAGE-BUILD-RECOVERY.md), not stack deletion.

## 5. Promote your local export and create the production admin

In the terminal with the exact successful `RC_CONTENT_EXPORT_DIR`:

```bash
python3 scripts/aws/deploy.py --profile saas-admin --stack RedCloverWebsiteStack promote-local --export-dir "$RC_CONTENT_EXPORT_DIR" --keep-stopped
```

A missing manifest is a local path/export problem; do not recreate the successful stack or migrations. The wrapper prompts privately for a new production admin name/email/password (at least 16 characters, entered twice). Do not create a first user beforehand: the initial importer refuses an already-populated target.

The wrapper snapshots RDS, validates media checksums, stages the package/credentials under a unique private encrypted S3 prefix and runs the importer in the deployed task network. Credentials are not command arguments, task overrides or logs. Successful staging cleanup removes the temporary package. `--keep-stopped` then returns without starting the service.

| Input | Transfer result |
| --- | --- |
| Pages | Same paths/copy/publication state; published record and current saved draft remain separate |
| Case Studies | Sections, original dates, status and legacy blog aliases |
| Media and relationships | Files uploaded through Payload; new IDs/filenames and remapped document/navigation relationships |
| Header/Footer/Site Settings | Copied with remapped relationships |
| Contact Settings | Recipient/sender copied, acceptance disabled for review |
| Administrator | New account from the interactive input |

Historical revisions, old local users/passwords/sessions, rate limits and hidden Posts are excluded. Keep the full local database backup for that history. Known local media URLs and absolute navigation links are rewritten; review other handwritten localhost URLs before publication.

The transaction receipt is keyed to the export. An exact retry after commit does not duplicate content, overwrite later edits or reset the password; use credentials from the **first successful import**. An uncertain commit retains media and directs you to retry that same export. Failed/timeout staging packages may still be in use: confirm the exact task stopped before deleting only its recorded private prefix, including historical versions because it contains the temporary password. Keep the `.local/aws-backups/.../transfer.json` receipt.

A committed import is not replayed just to start CMS. Continue with [Post-import launch](POST-IMPORT-LAUNCH.md); a new reviewed image uses a new tag and the same database.

## 6. Review production content and enable the contact form

Start the reviewed image and activate/enroll the [Cognito/TOTP gate](PAYLOAD-EXTERNAL-SECURITY.md), then log into the selected `CmsUrl` with the imported Payload account. Disabled MFA closes administration. Verify content, saved drafts, media, navigation and intended Home/Contact publication.

Review private Contact Settings and enable them deliberately. Sender must match the verified domain; sandbox recipient eligibility still applies. Run the selected stack's `check-contact` (see [Contact form](CONTACT-FORM.md)); it sends no mail.

## 7. Stage, review and transfer the public names

For deferred aliases:

```bash
python3 scripts/aws/deploy.py --profile saas-admin --stack RedCloverWebsiteStack publish --stage-only
```

```bash
python3 scripts/aws/deploy.py --profile saas-admin --stack RedCloverWebsiteStack cutover-site
```

Review the staged site and exact saved plan, then use its printed apply command when ready for live routing. [CloudFront cutover](CLOUDFRONT-CUTOVER.md) owns TXT proof, association, parameter reconciliation and scoped A/AAAA changes. Alias association changes routing **before DNS**; resume the original plan after partial progress.

Once both aliases and the stored parameter agree, ordinary `publish` is the ongoing content release. Confirm public pages/media/redirects and one deliberate enquiry's inbox receipt/Reply-To. Never repeat first-launch import or seed for later code/content releases.
