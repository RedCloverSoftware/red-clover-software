# Database metadata and cost follow-up

Use this when planning the unresolved RDS encryption/runtime-role work in [Security decisions](SECURITY-REVIEW.md). It is separate from an application release. The earlier owner evidence reported an unencrypted private database and broad runtime credentials; obtain fresh metadata before choosing grants or a cutover.

## Private database probe

The probe uses Python's standard library and your existing AWS CLI profile. It does not need workstation PostgreSQL, Docker builds, Node changes, port forwarding or a public database.

Inspect its plan first (AWS reads only):

```bash
python3 scripts/aws/database-probe.py --profile saas-admin --stack RedCloverWebsiteStack --region us-east-1
```

To execute the probe:

```bash
python3 scripts/aws/database-probe.py --profile saas-admin --stack RedCloverWebsiteStack --region us-east-1 --run
```

**`--run` changes AWS temporarily:** it registers a task definition and runs one brief billable Fargate task in the existing network. It does not change the service, DNS, security groups, database, users or grants. SQL is read-only and TLS-verified; it reads catalogs/migration names, not application rows or password catalogs.

The task is pinned to the running CMS image digest. It receives the execution role and DB-secret references required for startup, but no application task role, exposed port, Payload secret or app initialization. The caller does not retrieve secret values. It stops/deregisters only its own task/revision and saves marked output from its own log stream. Inactive task-definition metadata and logs may remain.

Review the printed `.local/security-probes/rc-db-....zip` before sharing it. If preparation/collection fails, retain the partial report and exact error; do not grant AdministratorAccess to get past an unknown denial.

Required permission categories are scoped CloudFormation/ECS/RDS/ECR metadata reads; ECS register/tag/run/stop/deregister; `iam:PassRole` for the existing CMS **execution** role and `ecs-tasks.amazonaws.com`; and CloudWatch reads for its log group. No caller secret-value access, ECS Exec, SSH or public RDS is needed.

If interrupted, use the exact temporary ARN/started-by value in the report to inspect and stop a still-running probe. Do not stop `CmsService`. The in-container watchdog exits after 60 seconds once Node starts; launcher image startup can take ten minutes. Share marked metadata, not unrelated CMS logs. If an approved database connection already exists, [Security evidence](SECURITY-EVIDENCE.md) gives the read-only SQL alternative.

## Plan the database change from evidence

Inspect object owners, default grants, role memberships, extension ownership and the applied ledger before defining separate runtime CRUD and maintenance roles. Do not rotate only a Secrets Manager value without changing the database credential and restarting tasks coherently.

Encryption needs a separate stop/snapshot/encrypted-copy/private-restore/validation/cutover operation. Keep the old database until restore/content/contact checks pass; reconcile CloudFormation ownership before retiring it. Do not hand-edit an ECS endpoint while IaC still points at the old instance. A rollback after accepting new writes requires data reconciliation, not a blind endpoint reversal. An acceptable maintenance window is a planning constraint, not a guarantee of AWS restore time.

## Measure cost before changing architecture

```bash
python3 scripts/aws/security-probe.py --profile saas-admin --stack RedCloverWebsiteStack --region us-east-1 --metrics --costs
```

`--costs` includes **account-wide**, not project-only, totals for 30 complete UTC days; it can incur a small Cost Explorer API charge and needs billing permissions. Review before sharing. Preserve AWS's returned currency/unit; do not extrapolate a few hours into an exact monthly bill. Cost Explorer grouped by Service and resource/tag detail is an alternative.

Inspect old stacks and retained snapshots/images for avoidable costs without deleting recovery data blindly. The current ALB/RDS/public-IPv4 baseline has idle costs. Stopping CMS alone breaks contact/media. Moving to a smaller hosting platform shifts backup, patching and recovery duties and needs a separate authentication/SES design; it is not part of this probe.
