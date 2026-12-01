# Local development

Use the repository's pinned Node/pnpm versions (see `package.json`; Docker and CI pin the matching runtime), Python 3, Docker and Compose. Run commands from the repository root. Local development requires no AWS credentials, public DNS changes or production database access.

## Keep existing work first

When replacing a source snapshot, preserve `.env` files, `.local`, `apps/cms/media`, the PostgreSQL volume, any newer lockfile/generated types and the **complete** migration history. Use the existing checkout/Compose project: changing the directory name can select a different named volume. `docker compose down` preserves data; `docker compose down -v` deletes it.

Do not rerun seed, historical backfills or content promotion on an existing database. Only a database still using the legacy section/Post model needs the [one-time conversion](SECTION-MODULARITY-RELEASE.md).

## First setup

Copy the examples only when the private files do not already exist:

```bash
cp -n apps/cms/.env.example apps/cms/.env
```

```bash
cp -n apps/site/.env.example apps/site/.env
```

Set a private random `PAYLOAD_SECRET` in the CMS file; `openssl rand -hex 32` generates one. Keep local URLs and the local database from the examples. Leave S3 settings empty and both email modes disabled.

```bash
corepack enable && corepack prepare pnpm@10.34.9 --activate
```

```bash
pnpm install --frozen-lockfile
```

If the lockfile does not match the manifests, reconcile it deliberately with `pnpm install --no-frozen-lockfile`, review the diff and commit it. Do not weaken CI's frozen install or use forceful audit fixes. Infrastructure tools are separate and needed only for infrastructure work: `npm --prefix infra ci`.

```bash
docker compose up -d
```

```bash
pnpm dev
```

The launcher starts Payload, waits for `/api/health` to read PostgreSQL successfully, then starts Astro. Both servers and PostgreSQL bind to loopback. Stop the launcher with Ctrl+C; PostgreSQL stays running.

| Service | Address |
| --- | --- |
| Public site | `http://127.0.0.1:4321` |
| Payload admin | `http://127.0.0.1:3000/admin` |
| PostgreSQL | `127.0.0.1:5432` |

For a genuinely empty database, create the first admin in Payload, then run `pnpm seed:cms` once. It refuses existing content. Existing databases retain their own content and users. Local uploads are files in `apps/cms/media`; a database dump alone cannot restore them.

## Environment ownership

| Setting | Meaning |
| --- | --- |
| Site `CMS_URL` | Build/server address for published CMS reads |
| Site `PUBLIC_CMS_URL` | Browser-reachable CMS address for images/contact; never a private hostname |
| Site `CMS_REQUIRED=true` | Fail if published content cannot be fetched; use for production |
| Site `PUBLIC_SITE_URL` | Canonical site origin embedded in built HTML |
| CMS `CMS_PUBLIC_URL`, `SITE_BASE_URL` | Editor/public origins used by security, preview and email links |
| CMS `DATABASE_URL`, `PAYLOAD_SECRET` | Private local credentials; never copy production credentials here |
| CMS `CMS_DB_PUSH=false` | Disable development schema synchronization for export/migration work |
| CMS `CMS_MEDIA_DIR` | Optional absolute directory for an existing local upload inventory |

The `.env.example` files own the full setting list. Use one consistent loopback hostname: cookies for `localhost` do not authenticate `127.0.0.1`. Never expose these development servers to the internet.

## Schema and generated files

Development startup normally synchronizes the schema. If export reports a missing table/column, stop other CMS writers, back up the database, then use `CMS_DB_PUSH=true pnpm --filter @red-clover/cms schema:sync`. A Next “Ready” message alone does not prove Payload initialized its schema.

Generate types after schema changes with `CMS_DB_PUSH=false pnpm --filter @red-clover/cms generate:types`. Regenerate the import map when admin components change with `CMS_DB_PUSH=false pnpm --filter @red-clover/cms generate:importmap`. Keep both tracked. Generate/review an incremental production migration against the existing snapshots; do not apply migrations blindly to a development database whose schema was already pushed.

## Review the static result

Keep PostgreSQL and `pnpm dev:cms` running. Stop the combined launcher first so port 4321 is free, then:

```bash
CMS_URL=http://127.0.0.1:3000 PUBLIC_CMS_URL=http://127.0.0.1:3000 CMS_REQUIRED=true PUBLIC_SITE_URL=http://127.0.0.1:4321 pnpm build:site
```

```bash
pnpm preview:site
```

Rebuild after each published content change. Local Astro development refetches on requests, but a new dynamic slug may need an Astro restart. Live Preview handles unsaved Page edits; see [Content](CONTENT.md). Use [local email capture](CONTACT-FORM.md) to review forms without sending mail.

## When something fails

| Symptom | First useful check |
| --- | --- |
| Launcher never starts Astro | Docker/port 5432, CMS environment, then `curl -fsS http://127.0.0.1:3000/api/health` |
| Save says “not allowed” | Use one CMS hostname; sign out/in there; inspect `/api/users/me` in that same browser |
| Preview image fails | Parent CMS session, iframe console and configured origins; do not weaken media access |
| `PayloadComponent not found` | Regenerate import map with the installed Payload version and restart CMS |
| Content disappeared | Check publication status, CMS fetch errors and `CMS_REQUIRED`; do not reseed |
| Missing uploaded file | Recover the original `apps/cms/media` file or set `CMS_MEDIA_DIR`; do not delete its database row to hide the error |

Share the failing command, status and redacted log. Never include cookies, JWTs, reset links, `.env`, real messages or database dumps in routine diagnostics.
