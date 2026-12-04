# PostgreSQL integration test shutdown — 4 December 2026

The test fixture now creates and closes the real PostgreSQL pool used by Payload.
A regression checks that no pooled connections survive teardown. The migration
CLI writes any generated types to the fixture's temporary directory. GitHub
Actions limits the integration step to six minutes and still requires it to
pass before production inspection.

On the supplied commit `d1c9623`, all nine database subtests passed, but the
worker still held one PostgreSQL session when the reproduction was stopped at
55 seconds. With the fix, `pnpm test:integration` passed all 12 reported tests
and exited normally in 12.57 seconds, leaving no database sessions. These were
local runs on Node 22.23.5, pnpm 10.34.9 and disposable PostgreSQL 16.16.
The identifier-length and concurrent-query warnings still appear. This change
does not modify the production CMS, schema or migrations.

# Public-site accessibility — 2 December 2026

- **RCS-01 and RCS-09.** The mobile disclosure closes on focus exit and on the switch to desktop navigation. Escape returns focus to Menu. The current link has an underline, and case-study articles identify Case Studies as their section. The optional analytics prompt appears in the page flow so it leaves navigation and keyboard focus visible on short screens.
- **RCS-02 and RCS-03.** The clover lawn and decorative sun are static. Darker fills preserve the illustrated headline. Across its 15 generated colours the minimum calculated contrast against paper is 4.62:1.
- **RCS-04, RCS-05, RCS-06 and RCS-10.** Carousel arrows update a polite status with the caption and position. The selected dot widens and gains a thicker border. Work renders its resolved gallery as captioned figures, including without JavaScript. Cleared galleries keep their editorial meaning. The six shipped captures have distinct, permission-neutral descriptions.
- **RCS-07 and RCS-08.** An address used as a callout label becomes a short email action plus selectable, wrapping text. Contact reports progress outside the busy form, blocks duplicate sends and preserves a newer draft when an earlier submission succeeds.

Thirty focused repository tests passed, along with a separate delayed-submit simulation and the documentation link check. Browser regressions for the audited interactions are included in `tests/e2e`. The locked Astro/Playwright installation and a local Chromium executable were unavailable here. Retest the published-content rendering, keyboard paths, screen-reader announcements, Firefox zoom and native Windows Contrast Themes before closing the audit.

# CI bootstrap for an existing manual deployment — 28 November 2026

- Added read-only attachment for a live project stack that predates the release contract. Bootstrap verifies the active ECS revision, image repository, database and distribution, then exercises the environment-bound inspector. Existing support roles are preserved.
- The optional workstation upgrade checks named CloudFormation change sets for protected resource removal or replacement before maintenance. It carries forward supported sizing, the admin gate and discoverable Google configuration.
- The first GitHub rollout compares the installed CMS source and verified site marker. Missing CMS provenance requires a full release. A matching CMS can stay online for the site publication, including immediately after a workstation upgrade.
- Verified with 81 isolated AWS/bootstrap regressions, documentation link checks and workflow parsing. Live OIDC, AWS resource state and production rollout require the operator’s accounts. [Existing-deployment setup](GITHUB-ACTIONS.md)

# First GitHub Actions bootstrap and rollout — 28 November 2026

- Added a workstation bootstrap for a new private business repository or an optional personal upstream/business fork. It binds the existing project stack, configures GitHub and IAM, and follows the exact validation, inspection and first deployment runs. Commands and recovery details are in the [bootstrap guide](GITHUB-ACTIONS.md).
- Isolated Docker and Astro builds from AWS credentials. Scoped the inspection, CMS, site and CloudFormation roles. Added immutable artifact selection, source compatibility checks, private contact preflight, family-wide writer checks, exact maintenance task tracking and public CDN byte verification.
- Updated the locked CDK library to 2.278.0 and CLI to 2.1149.0 after the prior infrastructure lock failed the high-severity audit gate. The one-time infrastructure update goes through the workstation CDK review.
- Verified locally with 107 application unit checks, 61 offline AWS/bootstrap regressions, 10 CDK construct assertions, test and infrastructure type checks, documentation link checks, both dependency audits, and GitHub workflow/action parsing. Rehearsed initial import and repeated seeding against a local Git remote, then compared CMS/site fingerprints with a fresh checkout. Browser and PostgreSQL coverage runs in GitHub Validate. Production OIDC exchanges, AWS mutations, a live deployment and inbox delivery require the owner's accounts.

# Contact protection, useful analytics and SEO — 13 November 2026

## Implemented

- Added invisible score-based reCAPTCHA through Google's current Cloud API:
  fixed action, exact host/origin, age/score/validity checks, failed-signal
  rejection, separate shared assessment quotas and atomic hashed token claims.
  Production has no bypass. Browser retries obtain fresh tokens and retain text
  on verification, network or malformed-response failures.
- Added branded HTML administrator enquiry email with a plain-text alternative.
  The final renderer revalidates all fields and escapes every dynamic HTML value;
  headers are fixed except the validated Reply-To. No customer input becomes
  markup, a link target, CSS or an attachment.
- Added consent-gated GTM/GA4 with five explicit events: clean page view, meaningful
  case-study read, contact start, SES-accepted form enquiry and separate email-link
  intent. A short-lived public case-study path supports assistance analysis.
  No form fields, raw queries, invented revenue or automatic click/scroll noise.
- Added a privacy page, current reCAPTCHA disclosure, accessible consent controls,
  refusal/revocation/expiry handling, and exact manual Google/GTM setup guides.
- Corrected canonical edge redirects, metadata/schema identities, genuine CMS
  dates, RSS discovery/token expansion, share/hero image dimensions and reserved
  routes. Published content disappearing mid-build now fails publication.
- Wired retained Google settings into CDK and both release paths. The private API
  key stays in one exact Secrets Manager secret; public builds use selected-stack
  outputs. Production readiness checks configuration before starting CMS.
- Expanded isolated, disposable-DB and browser regressions. Updated focused human
  guides and scoped agent guidance; the prior documentation/test overhaul remains.

## Verification

Passed **158 distinct isolated regression cases**: 106 application/content/test
safety, 43 offline AWS workflow and 9 CDK/function cases. The application suite
passed with 103 cases, then the final analytics changes passed all 12 analytics
cases (three additional expiry/restore regressions). Test TypeScript checks, documentation
links and integration-test syntax passed. Playwright discovered all **13 browser
cases**, without launching a browser or building either application.

**Not executed here:** PostgreSQL integration (no database service), Astro/Next
builds, browser execution, full application type checks, dependency audits,
GitHub Actions, live Google assessment/tag configuration or AWS/email deployment.
The DB/browser suites remain CI gates. Local Node is 24.22.1; CI/Docker remain
pinned to the project's supported toolchain. No live account was configured.

Eight protected generated/type/import-map/migration files remain byte-identical
to the preceding snapshot. No schema, dependency, owner data or migration-history
change is needed for this pass. Tests reuse the existing quota collection.

## Rollout and remaining observations

1. Follow [reCAPTCHA setup](RECAPTCHA.md): create the score-based site key/project
   and restricted server API key; store the latter in Secrets Manager.
2. Follow [Analytics](ANALYTICS.md): create GA4/GTM, configure the two prescribed
   tags and controlled variables, disable enhanced measurement and add public IDs.
3. Review/apply the infrastructure update using [AWS operations](AWS.md), then
   publish the matching Astro site. Old forms lack the token and the new CMS will
   refuse them. Keep the ordinary email link available during the transition.
4. Verify one deliberate enquiry's inbox/Reply-To, Google action/host, consent/tag
   behavior and the [SEO release checks](SEO.md). SES acceptance is not inbox proof.

The SEO audit includes source review and seven bounded live HTTP observations,
not Search Console, full live-content crawling or measured Core Web Vitals.
Legacy `/blog/<old-slug>` details retain their static immediate redirects; the
index and canonical aliases have real edge 301s. See the audit for the rationale.

Preserve private environments, `.local` receipts, uploads, database volumes and
any newer owner migration history when overlaying this complete source snapshot.
