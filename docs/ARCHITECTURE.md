# Architecture

## The two applications

Astro builds HTML from **published** Payload REST data. S3 and CloudFront serve that HTML; ordinary visitors do not query the CMS for page text. Two runtime paths still need the CMS: uploaded images and `POST /api/contact`. Stopping CMS therefore leaves static pages up but interrupts those paths and editing.

Payload/Next serves the editor and a restricted public API. PostgreSQL stores content, versions, contact quotas and hashed one-use CAPTCHA claims. Uploads live on disk locally and in a private S3 bucket in AWS; the CMS serves permitted raster files publicly. The CMS verifies Google reCAPTCHA before SES sends branded HTML enquiries with a plain-text alternative. Administrator recovery email remains separate.

```mermaid
flowchart TD
  Editor["Editor: Cognito + Payload"] --> CMS["Payload / Next"]
  CMS --> DB["PostgreSQL"]
  CMS --> Media["Upload storage"]
  CMS --> SES["SES email"]
  CMS -->|"published reads at build time"| Build["Astro build"]
  Build --> CDN["S3 / CloudFront"]
  Visitor["Visitor"] --> CDN
  Visitor -->|"contact POST / raster files"| CMS
```

Publishing a document and deploying HTML are distinct actions. Use a business Actions `site-only` release or `deploy.py publish` after editorial publication. There is no deploy webhook or GitHub credential in Payload.

## Where to change things

| Change | Start here | Also review |
| --- | --- | --- |
| Page field or section type | `apps/cms/src/fields/sections.ts`, `collections/Pages.ts` | Site `src/lib/types.ts`, `ContentSections.astro`, `preview/live.ts`; shared section resolver |
| Legacy content conversion | `packages/content/page-sections.mjs` | Its `.d.mts` contract and `apps/cms/src/import-staging.ts` |
| Public URL/path rule | `packages/content/routes.mjs` | CMS URL hooks and site route inventory |
| CMS fetching/publication checks | `apps/site/src/lib/cms.ts` | `apps/cms/src/security/publicReads.ts`, build failure behavior |
| Public markup/SEO | `apps/site/src/pages`, `components`, `layouts/BaseLayout.astro` | Preview output, sanitized Markdown, one meaningful H1 |
| Design tokens | `tokens.json` | Generated `apps/site/src/styles/tokens.css`; component styles stay local |
| Draft/media preview | `apps/site/src/preview`, CMS `PreviewMediaProvider.tsx` | `apps/cms/src/actions/admin.ts`, shared media inventory |
| Contact behavior | `apps/cms/src/contact` | `ContactSettings.ts`, `ContactRateLimits.ts`, site `ContactForm.astro` |
| Analytics and consent | Site `src/lib/analytics.ts`, `analyticsClient.ts`, `Analytics.astro` | [Exact GTM/event contract](ANALYTICS.md), public IDs in the selected stack |
| Authentication/public request policy | `apps/cms/src/security`, `proxy.ts`, owned Next routes | CDK listener rules and [HTTP contract](PAYLOAD-EXTERNAL-SECURITY.md) |
| Schema change | CMS collections/globals/fields | Generated types, import map if needed, incremental migration and snapshots |
| Application release | `scripts/aws/ci-release.py` | Business workflow, `ci_common.py` |
| Infrastructure/recovery | `infra/lib/infra-stack.ts`, `scripts/aws/deploy.py` | Exact stack ownership, DNS/alias receipts and database backups |

`packages/content` is deliberately small, framework-independent runtime JavaScript with `.d.mts` declarations for TypeScript consumers. Site `src/lib/types.ts` describes the public rendering contract; CMS `payload-types.ts` is generated from the full schema. Do not replace the site contract with the private generated CMS model.

## Content contracts that prevent surprising failures

- Pages use Payload `_status`; Case Studies use their own `status`. Both must exclude drafts from public lists and static paths.
- `layoutVersion: 2` makes `sections` authoritative, **including `[]`**. A fallback based on `.length` can resurrect content an editor deleted.
- Heroes and SEO are page fields. Header/Footer/Site Settings are public globals. Contact Settings is private and never enters Astro build data.
- Case Studies are the only publication type. `/case-studies` lists them, `/work/<slug>` opens them, and `/blog/<slug>` redirects through an explicit legacy alias. Hidden `posts` is a denied archive for conversion only.
- Title changes retain saved paths/slugs. Duplicate documents get new draft URLs; changing a URL deliberately does not create an automatic redirect.
- Initial copy is a seed/fallback, not a synchronization source. Never seed a populated database. Required production builds fail on CMS errors or invalid published routes.

## Boundaries worth preserving

Public content reads explicitly use `overrideAccess:false`, `user:null`, `draft:false`. Payload's Local API otherwise bypasses access checks by default. Public-query bounds, credential stripping and the signed ALB gate are separate protections; CORS is not authorization.

Cognito admits an administrator to the service; Payload authenticates their CMS account. Disabling the production Cognito gate **closes administration**. Preview receives draft data only in the CMS iframe; its selected image metadata comes through an authenticated CMS server action. Do not reopen media metadata APIs to repair preview. Public CMS images use anonymous CORS so an admin's cookies do not turn image loads into login redirects.

Local Payload normally pushes schema changes; production uses reviewed migrations. Export/migration generation can disable local schema push with `CMS_DB_PUSH=false`. Keep the complete existing migration ledger and snapshots. A source ZIP neither contains live content nor proves which migrations ran.

CI updates only image/count parameters on the deployed template. A source fingerprint prevents it from silently ignoring infrastructure changes. Those changes require a reviewed workstation CDK release; [AWS operations](AWS.md) explains the order.

## Visual and accessibility constraints

Use the existing paper/ink palette, square corners, structural borders, local fonts and component styles. See the [design reference](reference/MONOLITH-DESIGN-SYSTEM.md) and [hero exception](HERO-ART.md). `tokens.css` is generated; edit `tokens.json` first.

Keep content useful before JavaScript: semantic headings, native navigation/FAQ controls and initial gallery images. The contact form requires JavaScript for reCAPTCHA; its visible email link works without it. Preserve visible focus, keyboard control, reduced motion and descriptive alt text. Automated checks do not replace keyboard, screen-reader and narrow-screen review. Withholding a client name does not anonymize its screenshot; obtain permission or redact it before upload.
