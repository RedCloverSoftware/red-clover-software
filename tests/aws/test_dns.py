"""DNS plans are reversible, scoped and reject concurrent or complex records."""
from copy import deepcopy
from pathlib import Path

from support import OfflineTest, deploy, fixture_state


def record(name, kind, value, ttl=600):
    return {'Name': name, 'Type': kind, 'TTL': ttl, 'ResourceRecords': [{'Value': value}]}


def apply_exact(rows, changes):
    """Model Route 53's exact DELETE/CREATE contract; never accept an UPSERT."""
    result = deepcopy(rows)
    for change in changes:
        item = change['ResourceRecordSet']
        if change['Action'] == 'DELETE':
            result.remove(item)
        elif change['Action'] == 'CREATE':
            if any(row['Name'] == item['Name'] and row['Type'] == item['Type'] for row in result):
                raise AssertionError('CREATE would overwrite a concurrent record')
            result.append(deepcopy(item))
        else:
            raise AssertionError('DNS changes must use exact DELETE/CREATE')
    return result


class DnsPlanTests(OfflineTest):
    def test_cutover_preserves_mail_cms_and_unrelated_records_and_can_be_undone(self):
        unrelated = [record(deploy.DOMAIN + '.', 'MX', '10 mail.example.'),
                     record(deploy.DOMAIN + '.', 'TXT', '"v=spf1 include:example -all"'),
                     record('mail._domainkey.' + deploy.DOMAIN + '.', 'CNAME', 'dkim.example.'),
                     record('cms.' + deploy.DOMAIN + '.', 'A', '192.0.2.1')]
        old = record(deploy.DOMAIN + '.', 'A', '192.0.2.2')
        rows = [old, *unrelated]
        before = deepcopy(rows)
        changes, rollback = deploy.site_dns_changes(rows, 'dexample.cloudfront.net.')
        after = apply_exact(rows, changes)
        self.assertEqual(rows, before, 'Planning must not mutate its backup input')
        self.assertTrue(all(row in after for row in unrelated))
        self.assertEqual(len(deploy.address_records(after)), 4)
        self.assertCountEqual(apply_exact(after, rollback), before)
        self.assertEqual(deploy.site_dns_changes(after, 'dexample.cloudfront.net.')[0], [])

    def test_cutover_rejects_cname_and_routing_policy_instead_of_flattening_them(self):
        for item in (record('www.' + deploy.DOMAIN + '.', 'CNAME', 'legacy.example.'),
                     {**record(deploy.DOMAIN + '.', 'A', '192.0.2.2'), 'SetIdentifier': 'weighted', 'Weight': 10}):
            with self.subTest(record=item), self.assertRaises(RuntimeError):
                deploy.site_dns_changes([item], 'dexample.cloudfront.net.')

    def test_changed_record_would_reject_original_plan_instead_of_overwriting_it(self):
        old = record(deploy.DOMAIN + '.', 'A', '192.0.2.2')
        changes, _ = deploy.site_dns_changes([old], 'dexample.cloudfront.net.')
        with self.assertRaises(ValueError):
            apply_exact([record(deploy.DOMAIN + '.', 'A', '192.0.2.99')], changes)

    def test_alias_proof_preserves_existing_txt_values_ttl_and_mail(self):
        proof = record('_.' + deploy.DOMAIN + '.', 'TXT', '"other-verification"', ttl=1800)
        spf = record(deploy.DOMAIN + '.', 'TXT', '"v=spf1 -all"')
        before = deepcopy([proof, spf])
        changes, rollback, required = deploy.alias_verification_changes(before, 'dexample.cloudfront.net.', [deploy.DOMAIN, 'www.' + deploy.DOMAIN])
        after = apply_exact(before, changes)
        updated = next(row for row in after if row['Name'] == proof['Name'])
        self.assertEqual(updated['TTL'], 1800)
        self.assertIn({'Value': '"other-verification"'}, updated['ResourceRecords'])
        self.assertIn({'Value': '"dexample.cloudfront.net"'}, updated['ResourceRecords'])
        self.assertIn(spf, after)
        self.assertEqual(len(required), 2)
        self.assertCountEqual(apply_exact(after, rollback), before)
        self.assertEqual(deploy.alias_verification_changes(after, 'dexample.cloudfront.net', [deploy.DOMAIN, 'www.' + deploy.DOMAIN])[0], [])

    def test_alias_proof_cannot_expand_scope_or_replace_delegated_records(self):
        for name in ('other.example', 'cms.' + deploy.DOMAIN):
            with self.subTest(alias=name), self.assertRaisesRegex(RuntimeError, 'restricted'):
                deploy.alias_verification_changes([], 'dexample.cloudfront.net', [name])
        for kind in ('NS', 'CNAME'):
            with self.subTest(kind=kind), self.assertRaisesRegex(RuntimeError, 'delegation'):
                deploy.alias_verification_changes([record('_.' + deploy.DOMAIN + '.', kind, 'other.example.')], 'dexample.cloudfront.net', [deploy.DOMAIN])
        with self.assertRaisesRegex(RuntimeError, 'Unexpected CloudFront'):
            deploy.alias_verification_changes([], 'attacker.example', [deploy.DOMAIN])

    def test_site_dns_rechecks_saved_records_before_any_remote_mutation(self):
        old = record(deploy.DOMAIN + '.', 'A', '192.0.2.2')
        changed = record(deploy.DOMAIN + '.', 'A', '192.0.2.99')
        self.patch_object(deploy, 'backup', return_value=(Path('/unused'), [changed]))
        mutation = self.patch_object(deploy, 'changes_apply')
        with self.assertRaisesRegex(RuntimeError, 'changed since the alias transfer plan'):
            deploy.site_dns(apply=True, expected_records=[old])
        mutation.assert_not_called()
        self.aws.assert_not_called()

    def test_site_dns_requires_deployed_dual_stack_distribution_owning_both_aliases(self):
        out = fixture_state()['out']
        self.patch_object(deploy, 'outputs', return_value=out)
        self.patch_object(deploy, 'backup', return_value=(Path('/unused'), []))
        mutation = self.patch_object(deploy, 'changes_apply')
        baseline = {'Status': 'Deployed', 'DomainName': 'dexample.cloudfront.net', 'DistributionConfig': {'Enabled': True, 'IsIPV6Enabled': True, 'Aliases': {'Items': [deploy.DOMAIN, 'www.' + deploy.DOMAIN]}}}
        for variant in ('pending', 'ipv4-only', 'missing-alias'):
            dist = deepcopy(baseline)
            if variant == 'pending':
                dist['Status'] = 'InProgress'
            elif variant == 'ipv4-only':
                dist['DistributionConfig']['IsIPV6Enabled'] = False
            else:
                dist['DistributionConfig']['Aliases']['Items'].pop()
            self.aws.side_effect = None
            self.aws.return_value = {'Distribution': dist}
            with self.subTest(variant=variant), self.assertRaisesRegex(RuntimeError, 'must be deployed'):
                deploy.site_dns(apply=True)
        mutation.assert_not_called()
