# CDK infrastructure

Read [AWS operations](../docs/AWS.md) and [CI/CD](../docs/GITHUB-ACTIONS.md).

- Preserve existing logical IDs, retained storage and stack parameters. A
  source edit does not prove a deployed resource changed or a migration occurred.
- Keep RDS private, ECS reachable only through the ALB, public buckets blocked,
  and administration default-denied when the Cognito gate is disabled.
- Preserve immutable image tags, versioned media, scoped SES permissions and
  runtime secret injection. Never place credentials in outputs or static config.
- Keep Google public IDs as retained parameters; inject the private verifier key
  from the exact external secret ARN. Never make the execution policy for all
  essential secrets conditional on optional Google configuration.
- Existing unencrypted RDS requires an explicit migration plan; flipping a CDK
  property is not evidence of safe encryption or permission to replace the DB.
- Infrastructure changes require the owner's local reviewed deployment before
  application-only CI will accept the updated fingerprint. Do not bypass it.
- Run `npm --prefix infra test` for offline construct assertions after relevant
  changes. They inspect synthesized configuration, not live AWS enforcement.
