# Red Clover Software

A static business website in Astro, with Payload/Next for editing and contact delivery. PostgreSQL stores content; AWS hosts both applications. Publishing in Payload changes the CMS record. **A site rebuild and upload publish that content to visitors.**

## Start here

1. [Local setup](docs/LOCAL.md): preserve an existing checkout or start an empty development database.
2. [Architecture](docs/ARCHITECTURE.md): data flow, code ownership and the few contracts worth knowing before editing.
3. [Content and publishing](docs/CONTENT.md): drafts, sections, URLs, preview and safe image replacement.
4. [Testing](docs/TESTING.md): useful regression coverage, commands and what each check can establish.

The [documentation index](docs/README.md) routes less common tasks. [AWS operations](docs/AWS.md) and [GitHub Actions](docs/GITHUB-ACTIONS.md) cover releases; first-launch and recovery procedures are separate from ordinary updates.

For the contact/measurement rollout, start with [reCAPTCHA setup](docs/RECAPTCHA.md),
[GTM/GA4 configuration](docs/ANALYTICS.md) and the [technical SEO audit](docs/SEO.md).
Both application halves must be published together: the protected CMS rejects
old forms without a verification token. Google credentials and account/container
configuration are owner setup steps; the source snapshot does not activate them.

## Repository map

| Path | Owns |
| --- | --- |
| `apps/site` | Astro pages, public HTML, SEO, styles, browser enhancements and editor preview |
| `apps/cms` | Payload schema/access rules, Next HTTP boundary, contact delivery, migrations and maintenance commands |
| `packages/content` | Shared route, section, media and initial-content contracts; runtime JavaScript with TypeScript declarations |
| `infra` | AWS CDK resources; its own npm lockfile |
| `scripts/aws` | Workstation release/recovery tools and application-only CI release |
| `tests` and application test directories | Regression tests and isolated fixtures |
| `docs` | Onboarding, operating procedures and bounded recovery runbooks |

Applications use the root pnpm workspace/lockfile; infrastructure uses `npm --prefix infra ci`. Version pins live in the manifests, lockfiles, Dockerfile and workflow, rather than a separate documentation version table.

## Daily development

After [one-time setup](docs/LOCAL.md):

```bash
docker compose up -d
```

```bash
pnpm dev
```

Open `http://127.0.0.1:4321` and `http://127.0.0.1:3000/admin`. The launcher waits for database-backed CMS health before starting Astro. Contact and administrator email are disabled by default.

Keep `.env`, `.local`, `apps/cms/media`, the PostgreSQL volume, generated types and the complete migration history when updating an existing checkout. A source ZIP is **not** a content/database backup. Do not reseed a populated database or use `docker compose down -v` as a troubleshooting step.

## Before a release

Run the relevant [checks](docs/TESTING.md), review any schema migration, then follow the appropriate release lane in [AWS operations](docs/AWS.md). Production builds require published CMS content; fallback builds are development/test fixtures only. Use the [first CI/CD bootstrap and rollout guide](docs/GITHUB-ACTIONS.md) to attach the GitHub repository to the manually launched stack and roll out from its verified CMS and site fingerprints. Only the configured business repository can release. The optional personal upstream keeps Actions disabled.

Documentation describes source behavior. It does not establish which image, schema or AWS settings are currently deployed. [Security decisions](docs/SECURITY-REVIEW.md) distinguishes remaining infrastructure work from implemented application protections.
