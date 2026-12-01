# One-time legacy content conversion

Use this only for a database that still uses the old page modules/separate Posts model. Current V2 databases need ordinary editing and publication, not another upgrade. [History](HISTORY.md) records the transition; [Content](CONTENT.md) describes the current editor.

The importer converts legacy sections and Posts in place while preserving publication state. It is not a seed, a database reset or a local-to-production synchronization tool.

## Back up and stop writers

Keep the existing checkout/Compose project, private environments, media directory, generated types and complete migration history. Stop development servers, editors and other import processes through schema synchronization and conversion.

```bash
docker compose up -d postgres
```

```bash
RC_BACKUP_FILE="../red-clover-before-modular-$(date +%Y%m%d-%H%M%S).dump"; (umask 077; set -C; docker compose exec -T postgres pg_dump -U payload -d payload -Fc > "$RC_BACKUP_FILE")
```

Use the matching connection/backup process if your local credentials differ. Copy uploaded media separately; PostgreSQL does not contain its image bytes. Never use `docker compose down -v`.

## Synchronize, inspect, then apply

Install the reviewed dependency graph using [Local setup](LOCAL.md). With local configuration only:

```bash
CMS_DB_PUSH=true pnpm --filter @red-clover/cms schema:sync
```

Wait for **Local CMS schema synchronized** and successful exit. A Next “Ready” line alone does not establish schema initialization. Stop on proposed destructive changes; do not accept a reset.

```bash
pnpm import:cms:staging
```

Read the dry-run summary. It makes no editorial writes, but Payload initialization can still synchronize a development schema unless disabled. Apply only after the proposed changes match the intended transition:

```bash
CMS_STAGING_APPLY=1 pnpm import:cms:staging
```

```bash
pnpm dev
```

## Preservation and retry contract

| Input | Result |
| --- | --- |
| Existing Pages/Case Studies | IDs preserved; saved Page drafts and published records converted separately |
| Legacy Posts | Copied once into Case Studies; original hidden/API-denied archive retained |
| Draft content | Remains unpublished |
| Legacy `/blog/<slug>` | Explicit alias on the converted study; deterministic suffix on slug conflict |
| Existing V2 sections | Authoritative, including `[]`; rerun does not resurrect deleted blocks or overwrite edited copy |
| Old Articles listing block | Converted to Case Studies listing, including on an already-V2 page |
| Local users/media | Not reset or copied |

Editorial writes use one PostgreSQL transaction. Before apply, private JSON before-images are written to `.local/staging-backups/before-modular-upgrade-*.json`; `CMS_STAGING_BACKUP_DIR` can select a private absolute path. These are recovery references for touched content, not substitutes for the pre-schema full backup.

Import source IDs/archive markers prevent duplicate converted studies and prevent recreation after an editor deliberately deletes one. Legacy stored columns remain for compatibility. If both old `/blog` and canonical `/case-studies` Pages exist, IDs are preserved and the canonical listing wins. The import adds a form to the legacy Contact page but never chooses/enables a recipient.

## Review the result

Check section order and intentional empty bodies on Home, a service and a custom page; preview images/gallery selection; published and saved-draft separation; case-study listings/details and legacy redirects. Configure [local capture](CONTACT-FORM.md) separately if reviewing the form. Publish intended content and rebuild the static site; there is no deployment webhook.

A production conversion is separate: preserve its real ledger, generate/review only needed incremental migrations, stop writers and take a durable RDS snapshot through the [deployment wrapper](AWS.md). Local schema push and container-local before-images are not production backups. The existing `--upgrade-content` path is for a specifically reviewed unconverted production database, never a routine release flag.
