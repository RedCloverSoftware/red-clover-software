# Release a stale CMS address before first launch

**Current deployment finding:** the supplied AWS inventory confirms this particular CMS target exists and belongs to `RedCloverInfraStack`, alongside the old public site and database. Do not apply the stale-record workflow to it. Continue with [SEPARATE-CMS-HOSTNAME.md](SEPARATE-CMS-HOSTNAME.md), which uses `payload.redcloversoftware.ca` for the separate new stack. The instructions below remain available only for a genuinely stale record.

Use this only when `deploy-cms` stops because an existing `cms.redcloversoftware.ca` address is not owned by the new stack, and that address points to an obsolete load balancer. A missing result from `elbv2 describe-load-balancers` alone does not establish this: Classic ELB uses a separate API, and a Route 53 alias can point to another account's load balancer.

The observed blocking record was one plain A alias to `dualstack.redclo-cmsal-mguy94usmrjr-954620119.us-east-1.elb.amazonaws.com.`. Recovery reads the actual current record instead of hardcoding or reconstructing it.

Overlay this source in the existing checkout, retaining `.env` files, uploads, generated migrations, the database volume, and `.local` exports/backups. No dependency install, schema synchronization, new export, or SES setup is needed for this script change.

## 1. Prepare a plan

From the project root:

```bash
python3 scripts/aws/deploy.py --stack RedCloverWebsiteStack release-stale-cms-dns
```

This makes no AWS changes. It backs up the entire public zone and checks:

- There is exactly one CMS address record, a plain A alias to an ELB endpoint in us-east-1. Additional AAAA/CNAME records, routing policies and health checks require manual review.
- The selected stack does not already manage `CmsDnsRecord`.
- Neither the ELBv2 nor Classic ELB inventory in the selected account contains the target, after normalizing the optional `dualstack.` prefix.
- Neither the ordinary nor `dualstack.` endpoint resolves through the workstation's system resolver. Access errors and temporary DNS failures stop the operation. A resolving endpoint also stops it, even if it is absent from the selected account.

If these checks pass, it saves `cms-dns-plan.json`, `target-evidence.json`, and a `cms-dns-restore.json` batch alongside the full-zone backup. The plan binds the exact record to the account, profile, region, hosted zone and chosen stack. Review that these identify your obsolete CMS endpoint. The checks are evidence of staleness, not proof of historical ownership; resolve unexpected account or DNS behavior before applying. An older stack can still have the record in its template even after its load balancer disappeared. This tool does not adopt, delete or modify that old stack; avoid redeploying old infrastructure that could reclaim this hostname.

## 2. Apply the printed command, then resume deployment

Run the exact `release-stale-cms-dns --plan ... --apply` command printed by step 1. The printed path is quoted for checkout names containing spaces.

Apply takes another full-zone backup, repeats the target checks, and requires the CMS record to match the saved plan. It submits one exact `DELETE` and waits for Route 53 `INSYNC`. It touches no apex/www, CloudFront aliases, Proton Mail MX/SPF/DKIM/DMARC, certificate validation, or other DNS records. A changed target causes a stop. `deploy-cms` never invokes this removal automatically.

After **Released only cms.redcloversoftware.ca A**, retry your paused deployment:

```bash
python3 scripts/aws/deploy.py --stack RedCloverWebsiteStack deploy-cms --fresh --keep-stopped --defer-site-aliases --image-tag first-launch-v2
```

CDK will create the new CMS address as a resource owned by `RedCloverWebsiteStack`. The CMS name remains absent between release and successful provisioning. The old apex/www site remains in place during this staged deployment. Continue [FIRST-LAUNCH.md](FIRST-LAUNCH.md) steps 5–6 to import your existing local export and configure contact delivery; then follow the staged publish/cutover branch.

If the delete succeeded but the wait was interrupted, the saved receipt contains the Route 53 change ID. Wait for that change with `aws route53 wait resource-record-sets-changed --id CHANGE_ID --profile saas-admin --region us-east-1` before deploying. A repeated recovery command reports no action when the CMS name is already absent and refuses to delete a different replacement record.

## Recovery if needed

The apply backup's `cms-dns-restore.json` contains a single `CREATE` of the original record. Restore it only if the CMS name remains absent and there is a reason to restore the old endpoint; restoring a stale alias does not restore its load balancer. Use the actual saved path:

```bash
aws route53 change-resource-record-sets --hosted-zone-id Z04275671DBKK3Z387X6L --change-batch 'file:///absolute/path/to/cms-dns-restore.json' --profile saas-admin --region us-east-1 --no-cli-pager
```

This refuses to overwrite an existing replacement A record. Do not replay the entire zone backup or remove the new stack's CMS record.

References: [ELB alias targets across accounts](https://docs.aws.amazon.com/Route53/latest/DeveloperGuide/resource-record-sets-values-alias-common.html), [exact Route 53 DELETE values](https://docs.aws.amazon.com/Route53/latest/APIReference/API_ChangeResourceRecordSets.html).

This is a recovery procedure, not evidence that a live repair completed. Confirm current records, ownership and the exact saved plan before applying changes; offline tests cannot establish live DNS propagation.
