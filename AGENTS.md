# Red Clover: working guidance

Astro publishes static HTML; Payload owns editorial content and the contact API;
CDK owns AWS resources. Start with [README.md](README.md) and use
[docs/README.md](docs/README.md) to find the relevant guide. Package manifests,
lockfiles and source are authoritative for versions and current behavior.
Historical handoffs are evidence, not proof of what is deployed today.

## Find the boundary

| Work | Read next |
| --- | --- |
| Static rendering, browser behavior, preview | [apps/site/AGENTS.md](apps/site/AGENTS.md) |
| Payload fields, access, contact, migrations | [apps/cms/AGENTS.md](apps/cms/AGENTS.md) |
| Shared editorial conversion and routing | [packages/content/AGENTS.md](packages/content/AGENTS.md) |
| AWS operations or release scripts | [scripts/aws/AGENTS.md](scripts/aws/AGENTS.md) |
| Infrastructure resources and permissions | [infra/AGENTS.md](infra/AGENTS.md) |
| Regression tests and fixtures | [tests/AGENTS.md](tests/AGENTS.md), [docs/TESTING.md](docs/TESTING.md) |

Read scoped guidance before editing those files, including when your session
starts at the repository root. Do not assume an IDE loads all nested guides.

## Changes that cross applications

- Keep Payload fields, generated CMS types, `packages/content`, Astro types,
  static rendering and live preview aligned. Editor controls must affect output
  or explicitly explain their limited scope.
- `layoutVersion: 2` makes `sections` authoritative, including `[]`. Never
  resurrect deleted sections with a length/truthiness fallback.
- Pages publish through `_status`; Case Studies through `status`. The hidden
  `posts` collection exists for legacy conversion only. Preserve IDs, routes,
  draft state and migration history; never reseed a populated database.
- Private Contact Settings and AWS credentials stay in the CMS. `PUBLIC_*`
  values are browser-visible. Publishing CMS content requires a static rebuild.
- Preserve semantic HTML, one H1, keyboard access, visible focus, reduced motion,
  URL validation and sanitized Markdown. Do not invent client facts or approval.

## Verification and delivery

- Choose checks by changed boundary using `docs/TESTING.md`. Tests must assert
  observable failures or safety contracts, not snapshots of incidental markup.
- Honor an explicit source-only/no-build request. Otherwise run the relevant
  isolated regression suite when changing behavior. State exactly what ran;
  source inspection is not build, browser, AWS or inbox validation.
- Test fixtures must not read production credentials, contact a live CMS, send
  real email or mutate AWS. Database tests require a separate disposable DB.
- Deployment, real submissions, migrations against owner data and recovery
  operations require an explicit task requesting them. CI authorization belongs
  to the configured business repository and production environment.
- Coordinate file ownership when delegating. Keep CLI examples on one line.
- When delivering from a ZIP, include a complete updated source snapshot and a
  short change/verification note. Preserve tracked lockfiles, generated Payload
  types, import map and every migration source/snapshot. Exclude secrets,
  `.local`, exports, uploads, dependencies and build/test output.

## Code Review Rules

- Flag anonymous Payload Local API calls missing `overrideAccess: false`,
  `user: null` or `draft: false`, and any route bypass of the signed admin gate.
- Flag production publication that permits fallback CMS content, changes public
  URLs without redirects, or exposes private globals in static/browser output.
- Flag release paths that mutate the wrong stack, migrate before stopping
  writers/snapshot completion, weaken exact OIDC trust, or alter mail DNS.
