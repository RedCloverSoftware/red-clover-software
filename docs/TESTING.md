# Tests that protect expensive failures

The suites target data exposure, lost enquiries, false analytics conclusions,
broken publication and unsafe releases. CI uses required synthetic CMS content
rather than accepting a fallback site when the CMS is unavailable.

## Choose a check

Run from the repository root after `pnpm install --frozen-lockfile` and
`npm --prefix infra ci`, using the pinned toolchain in [LOCAL.md](LOCAL.md).

| Command | Protects | Boundary and limit |
| --- | --- | --- |
| `pnpm test` | Fast app regressions, AWS release decisions, test types, broken doc links | Includes `test:unit`, `test:aws`, `test:typecheck`, `docs:check`; no DB/browser/cloud |
| `pnpm test:unit` | Anonymous reads, signed-admin gate, contact/token rejection and replay, escaped email, consent/event semantics, SEO metadata, legacy sections, unsafe URLs/Markdown, CMS pagination | Actual production functions; Google/SES transports stubbed; client uses local HTTP |
| `pnpm test:aws` | Legacy stack adoption, role preservation, proposed resource replacement, rollout selection, dispatch recovery, stop/snapshot/migrate ordering, CMS/source agreement, artifact paths, CDN byte comparison, DNS and mail preservation | Python stdlib; real AWS/network/process effects rejected by default |
| `npm --prefix infra test` | Private network/storage, closed admin gate, TOTP, exact Google-secret access, CSP, canonical redirects, DNS ownership | Real CDK constructs and executable CloudFront function cases; not deployed AWS |
| `pnpm test:integration` | Migration/schema compatibility, real Payload access/draft isolation, atomic assessment/send quotas and CAPTCHA replay claims | Real PostgreSQL 16; isolated settings described below |
| `pnpm test:e2e` | Rendered routes/indexing/JSON-LD, mobile menu focus, forced-colour carousel selection, the Work gallery without JavaScript, email reflow, pending contact drafts, preview disable, anonymous images, consent and lead semantics | Built Astro and Chromium with synthetic CMS content and intercepted Google/contact requests. Native screen-reader speech, Firefox text-only zoom and Windows Contrast Themes need manual retests. |

Application type checks remain `pnpm typecheck`; infrastructure compilation is
`npm --prefix infra run build`. They complement tests and do not replace them.
The unit runner uses Node's built-in test framework and `tsx`; Python uses
`unittest`; browser tests use Playwright. There is no coverage percentage gate.

## PostgreSQL tests

Use a fresh test container, separate from local authored content:

```bash
docker compose -p red-clover-tests -f compose.test.yml up -d --wait
```

```bash
TEST_DATABASE_URL=postgres://payload:payload@127.0.0.1:55432/red_clover_test TEST_DATABASE_RESET=red_clover_test pnpm test:integration
```

The explicit acknowledgement allows writes; it does **not** reset anything. The
harness accepts only loopback, the `payload` user and `red_clover_test` database,
refuses URL overrides and an existing populated public schema, and never falls
back to `DATABASE_URL`. It disables schema push, S3 and mail, runs the actual
committed migrations, then exercises the real Payload config and access rules.

The integration fixture owns the PostgreSQL pool used by Payload. It closes the
pool during teardown and checks that the connection count reaches zero. With
the pinned 3.93.0 adapter, calling `payload.destroy()` alone leaves a startup
connection checked out. Generated test files stay in a temporary directory.
On a clean run the database URL safety test also finishes and Node prints its
final TAP totals. The Actions integration step has a six-minute timeout so a
future worker that stays open fails validation.

The suite leaves fixture rows for debugging. Before another run, remove only
the test service and its disposable volume, then start it again:

```bash
docker compose -p red-clover-tests -f compose.test.yml down --volumes
```

Do not point the suite at a tunnel to an owner database. Loopback checks cannot
detect a deliberately forwarded remote database. Nothing here seeds, exports,
resets or migrates the normal `payload` authoring database.

## Browser tests

Install the browser once locally:

```bash
pnpm exec playwright install chromium
```

Then run `pnpm test:e2e`. CI installs Chromium's OS dependencies too. On a local
distribution without supported bundled dependencies, use a suitable Linux CI
runner/container rather than changing assertions to work around launch failures.

The harness reserves loopback ports **4325/4326**, requires CMS responses and
builds into `apps/site/dist-test`, separate from deployable `dist`. It never reuses
an existing server. Browser traffic is restricted to fixtures; analytics cases
proxy the local bytes into a synthetic canonical HTTPS origin to exercise the
real production-origin guard. Google scripts and contact responses are faked,
and all other external traffic is blocked. API reads do not follow
redirects. No real inbox or account is involved. Tests use semantic expectations,
not pixel snapshots, and retries are disabled so flakes cannot become green runs.

On failure, inspect `test-results` traces/screenshots and `playwright-report`.
CI retains these synthetic-fixture artifacts for seven days. Use
`pnpm exec playwright show-report` locally for the HTML report.

## CI and failure interpretation

The required **Validate** job checks its business binding, runs a fresh PostgreSQL service, and exercises the fixture browser build, audits and types. A protected read-only inspection follows. CMS and Astro builds run in separate jobs without AWS credentials or an OIDC grant. The deployment jobs verify their same-run artifact IDs and hashes before publication. The [release guide](GITHUB-ACTIONS.md) lists the expected jobs and recovery paths.

| Failure | Investigate first |
| --- | --- |
| Frozen install | Manifest/lock mismatch; regenerate the lock with pinned pnpm, never loosen CI |
| DB refuses nonempty schema | Recreate the disposable test container; do not drop authoring data |
| Migration/schema test | Missing/reordered migration or model/history drift; do not enable push |
| Contact/private-read assertion | Actual permission, validation or quota change; do not relax expected denial |
| reCAPTCHA/email assertion | Action/host/age/score checks, replay ordering or escaping; never fix by permitting unverified mail |
| Analytics assertion | Consent state, clean URLs and accepted-versus-generic success; do not count attempts as leads |
| SEO assertion | Canonical path, actual CMS dates, structured-data IDs and indexability; do not invent metadata to pass |
| Browser server start | Fixture port conflict, Astro build error or missing Chromium dependencies |
| AWS/CDK assertion | Changed safety contract; compare the intended deployment behavior before updating expectations |

These suites do **not** certify deployed IAM, ALB/Cognito authentication, RDS TLS,
email inbox delivery, live Google scoring/tag configuration, Search Console,
Core Web Vitals, real content correctness or a restore procedure. The DB
suite reaches Payload Local API/public-read logic; proxy routing is a separate
unit boundary. The browser suite tests Astro against a fixture CMS. Live rollout
checks remain explicit operations in [AWS.md](AWS.md).

## Adding a useful test

Name the costly failure and reproduce it at the lowest real boundary that can
catch it. A mock-based quota test cannot prove database uniqueness under a race;
a database test need not launch a browser to prove it. Prefer synthetic fixtures,
controlled clocks and concrete negative cases. Do not add getters/setters tests,
source-string assertions, snapshots of large generated output or sleeps to hide
timing problems. Add a browser case only when browser behavior is the risk.

This release's execution evidence and unrun checks are in [CHANGES.md](CHANGES.md).
