# Resume after an image build fails

A successful CloudFormation base deployment followed by a local Docker/TypeScript failure is **not** a failed stack creation. Keep the stack, database, exported content and `.local` receipts. Do not run failed-create recovery or repeat a completed import to fix a compiler error.

## Inspect the failing stage

| Evidence | Implication |
| --- | --- |
| Base stack reached success; Docker failed before push | Preserve the stack and fix the image source/dependencies |
| `tsc --noEmit` names a seed/backfill/import file | The compiler checked that file; do not execute the maintenance command merely because it appears in a diagnostic |
| Missing declared dependency | Reconcile/install the workspace graph; copying a ZIP does not install packages |
| Generated type mismatch | Preserve real generated types and adjust the code/contract; do not exclude files or disable checking |
| Migration/startup failed after push | This is a later release stage; inspect ledger/task logs and use [AWS recovery](AWS.md) |

Earlier fixes projected generated global interfaces with `Object.fromEntries(Object.entries(value))` instead of pretending they had a string index signature, and used Payload collection-write types for creation plans. Those are useful precedents, not a reason to repeat old backfills.

## Resume deliberately

Keep private configuration, uploads, database volume, successful export, generated types and complete migration snapshots. Use [Local setup](LOCAL.md) for locked installation, then collect all compiler errors together:

```bash
pnpm --filter @red-clover/cms typecheck
```

For a genuinely new target still awaiting import, resume the same stack with its original hostname/deferred-alias/keep-stopped choices and a **new unused image tag**:

```bash
python3 scripts/aws/deploy.py --profile saas-admin --stack RedCloverWebsiteStack deploy-cms --keep-stopped --defer-site-aliases --cms-subdomain payload --image-tag launch-UNIQUE
```

For a populated/live target, use the ordinary [existing-stack release](AWS.md) instead. If import already succeeded but launch remains unfinished, use [Post-import continuation](POST-IMPORT-LAUNCH.md). Never reuse an old pushed tag, replace migration history or reapply first-launch flags blindly.

The historical successful base instance was `arn:aws:cloudformation:us-east-1:807434077491:stack/RedCloverWebsiteStack/7a794480-de25-11f1-b3c3-0afffb250869`, distribution `E3BPD43MD52YLF`. These identify old evidence only; verify current ownership/state before an operation. The separate failed-create runbook's exact-ARN exception does not apply to this successful instance.
