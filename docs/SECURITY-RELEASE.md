# Existing-stack release

The accumulated security-release checklists are consolidated into [AWS operations](AWS.md). It covers dependency/check preparation, migration review, immutable tags, snapshots, first media-versioning propagation, CMS restart, static publication and failure recovery.

Use [CMS HTTP boundary](PAYLOAD-EXTERNAL-SECURITY.md) for Cognito activation/recovery, [Administrator workflows](PAYLOAD-ADMIN-WORKFLOWS.md) for reset mail/preview/sign-out, and [Security decisions](SECURITY-REVIEW.md) for unresolved RDS/role/monitoring work.

Do not replay first-launch import or seed on the populated site. Preserve the actual migration ledger, private configuration, media and `.local` receipts. Source changes and local test results do not establish live deployment state.
