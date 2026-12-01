# AWS operations and release scripts

Use [AWS.md](../../docs/AWS.md) and [GITHUB-ACTIONS.md](../../docs/GITHUB-ACTIONS.md).
Recovery guides describe specific situations, not permission to replay them.

- Require the explicit intended stack/profile and verify ownership. Never adopt
  a stack, database, hostname or retained resource from a convenient name alone.
- Existing sites use application updates. Do not replay initial `deployCms=false`,
  seeding, promotion, `--fresh` or deferred-alias setup on an active installation.
- CI is application-only: reuse the deployed CloudFormation template, preserve
  retained parameters, and gate changed infrastructure on its source fingerprint.
  Public Google build IDs come from the selected stack, with parameter/output
  agreement checked before mutation; ambient environment must not override them.
- Full release must verify writers stopped and snapshot available before
  migrations. Failure keeps CMS stopped; never automate database rollback or
  restart an unknown schema. Workstation activity is outside GitHub concurrency.
- Keep OIDC trust exact to the business repository/environment and CloudFormation
  execution permissions narrow. Personal upstream does not deploy.
- Back up the full DNS zone before mutations. Site cutover touches only approved
  apex/www A/AAAA and explicit alias ownership TXT proof. Preserve unrelated mail
  records. Alias transfer changes routing before DNS; target readiness comes first.
- Never log secret values, export private data into test fixtures or treat
  `contact:check` as proof an email reached the inbox.
- Use `pnpm test:aws` for offline regression tests. Tests must block subprocess
  and network side effects by default; do not require local AWS credentials.
