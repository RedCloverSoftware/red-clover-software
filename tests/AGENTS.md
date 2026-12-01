# Regression tests

See [TESTING.md](../docs/TESTING.md) for commands, isolation and scope.

- Start with a concrete failure: leaked draft/private data, lost contact message,
  exceeded delivery budget, missing route/content, unsafe release or DNS mutation.
- Exercise production functions and real boundaries where practical. Mock AWS/SES
  transports, not the decision under test. DB tests apply actual migrations and
  use actual access rules; fixture CMS browser tests do not prove Payload access.
- Use synthetic content. Test URLs, credentials and DB names must be obviously
  disposable. Fail when infrastructure is missing; never skip the entire suite
  into a green release gate. Never fall back to `DATABASE_URL` or an existing server.
- Keep tests deterministic: explicit clocks, controlled responses and stable
  semantic assertions. Avoid screenshot baselines, giant snapshots, coverage
  quotas, arbitrary sleeps and tests that inspect source strings.
- Keep fast isolated suites separate from PostgreSQL and browser suites. No
  `test.only`, silent retries, swallowed errors or external-network dependencies.
- Extend the nearest suite and update the risk table when adding a new boundary.
