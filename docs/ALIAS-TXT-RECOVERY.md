# Resume cutover after CloudFront rejects missing TXT proof

The owner's 2026-11-12 apply log passed `contact:check`, then `AssociateAlias` returned `IllegalUpdate: Invalid or missing alias DNS TXT records`. The script incorrectly assumed same-account ownership could always skip DNS proof. This repair prepares proof before retrying the existing transfer; it does not rebuild CMS, re-import content, or change the selected distributions.

| Verification name | Type | Value for this launch |
| --- | --- | --- |
| `_.redcloversoftware.ca` | TXT | `d2oh1uwslid4gf.cloudfront.net` |
| `_www.redcloversoftware.ca` | TXT | `d2oh1uwslid4gf.cloudfront.net` |

The apex name includes **a dot after the underscore**. Neither name is the root TXT/SPF record or `_dmarc`. Values omit `https://` and a trailing dot; the wrapper supplies Route 53's TXT quoting.

## Resume the original plan

Replace `scripts/aws/deploy.py` in the existing project with this updated file, or overlay the source ZIP while preserving `.env`, `.local`, uploads, generated types and the complete migration chain. No dependency installation, CMS build, migration, content import, seed, or site rebuild is required for this local script repair.

From the project root:

```bash
python3 scripts/aws/deploy.py --profile saas-admin --stack RedCloverWebsiteStack cutover-site --plan ".local/aws-backups/20261112T151721.387493Z-alias-cutover-plan/alias-plan.json" --apply
```

This remains a live cutover command. It rechecks ownership and readiness, backs up the full DNS zone, and prepares TXT proof only for aliases still awaiting transfer. Old format-1 plans remain supported: proof is derived from their validated target and fixed apex/www scope. The backup includes separate `alias-verification-plan.json`, `alias-verification-rollback.json`, and any applied-change receipt.

Existing plain TXT values and TTLs are retained; the new value is appended only when absent. CNAME/delegation/routing-policy conflicts at those names stop the operation. Exact DELETE/CREATE transactions reject concurrent record changes. The wrapper waits for Route 53 `INSYNC`, rechecks the records, and resumes the alias transfer. An alias already on the target is retained. Proton's MX, root TXT/SPF, DKIM, DMARC and unrelated records are outside these changes. The final address update remains restricted to apex/www A/AAAA.

Wait for **Cutover complete**. Check the live site, then submit one deliberate contact enquiry and confirm inbox receipt and Reply-To. The successful readiness check did not send an email. Keep the old stack and all backup directories; proof records are left in place after success or failure.

## If CloudFront still cannot see the TXT proof

`INSYNC` covers Route 53 authoritative servers, not expiration of CloudFront's previous cached responses. Keep the proof records in place and check public resolution:

```bash
dig +short TXT _.redcloversoftware.ca
```

```bash
dig +short TXT _www.redcloversoftware.ca
```

Both should include `"d2oh1uwslid4gf.cloudfront.net"`. If they do, allow cached missing answers to expire and retry the same apply command. If they do not, compare this hosted zone's nameservers with public delegation:

```bash
aws route53 get-hosted-zone --id Z04275671DBKK3Z387X6L --profile saas-admin --query 'DelegationSet.NameServers' --output json --no-cli-pager
```

```bash
dig +short NS redcloversoftware.ca
```

Do not automatically change delegation: mail DNS also depends on it. Share these read-only results and the new cutover output if proof is still unavailable. Do not manually detach an alias, replace root TXT records, or launch concurrent apply commands.

## Basis and verification limits

AWS documents the [underscore TXT names and target values](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/alternate-domain-names-move-create-target.html). Its same-account skip guidance does not match this launch's observed `AssociateAlias` rejection. This repair retains the already-planned standard-distribution transfer API described in the [move guide](https://docs.aws.amazon.com/AmazonCloudFront/latest/DeveloperGuide/alternate-domain-names-move-options.html). [Route 53 change batches](https://docs.aws.amazon.com/cli/latest/reference/route53/change-resource-record-sets.html) document atomic record changes and `INSYNC` semantics.

This is a recovery procedure, not evidence that a live repair completed. Confirm current records, ownership and the exact saved plan before applying changes; offline tests cannot establish live DNS propagation.
