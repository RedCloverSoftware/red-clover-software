"""No release may infer ownership or readiness from a matching resource name."""
from copy import deepcopy
from pathlib import Path
import tempfile

from support import OfflineTest, ci_common, deploy, fixture_state


class DiscoveryTests(OfflineTest):
    def setUp(self):
        super().setUp()
        self.state = fixture_state()
        self.patch_object(deploy, 'stack', side_effect=lambda: self.state['stack'])
        self.patch_object(deploy, 'REGION', 'us-east-1')
        self.patch_object(ci_common, 'infra_hash', return_value='fingerprint')
        self.repository = {'imageTagMutability': 'IMMUTABLE'}
        self.versioning = {'Status': 'Enabled'}
        self.distribution = {'DistributionConfig': {'Enabled': True, 'Aliases': {'Items': [deploy.DOMAIN, 'www.' + deploy.DOMAIN]}}}
        self.aws.side_effect = self.dispatch

    def dispatch(self, service, operation, *args, **kwargs):
        responses = {
            ('sts', 'get-caller-identity'): {'Account': self.state['account']},
            ('cloudformation', 'list-stack-resources'): {'StackResourceSummaries': self.state['resources']},
            ('ecs', 'describe-services'): {'services': [self.state['service']]},
            ('ecs', 'describe-task-definition'): {'taskDefinition': self.state['definition']},
            ('rds', 'describe-db-instances'): {'DBInstances': [self.state['db_instance']]},
            ('ecr', 'describe-repositories'): {'repositories': [self.repository]},
            ('s3api', 'get-bucket-versioning'): self.versioning,
            ('cloudfront', 'get-distribution'): {'Distribution': self.distribution},
        }
        self.assertIn((service, operation), responses, 'Unexpected AWS operation')
        return responses[(service, operation)]

    def set_output(self, key, value):
        next(item for item in self.state['stack']['Outputs'] if item['OutputKey'] == key)['OutputValue'] = value

    def set_parameter(self, key, value):
        next(item for item in self.state['stack']['Parameters'] if item['ParameterKey'] == key)['ParameterValue'] = value

    def test_existing_owned_stable_stack_is_discovered_without_mutations(self):
        result = ci_common.discover()
        self.assertEqual(result['database'], 'project-db')
        self.assertEqual(result['out']['CmsTaskDefinitionArn'], self.state['service']['taskDefinition'])
        self.run.assert_not_called()

    def test_wrong_project_tag_fails_before_any_other_discovery(self):
        self.state['stack']['Tags'] = [{'Key': 'Project', 'Value': 'some-other-project'}]
        with self.assertRaisesRegex(RuntimeError, 'not tagged for this project'):
            ci_common.discover()
        self.aws.assert_not_called()

    def test_changed_infrastructure_requires_local_deployment_first(self):
        self.set_output('ApplicationInfraHash', 'not-this-checkout')
        with self.assertRaisesRegex(RuntimeError, 'Infrastructure source differs'):
            ci_common.discover()
        self.aws.assert_not_called()

    def test_stopped_or_not_cut_over_service_is_never_adopted_by_ci(self):
        for key, value in [('SiteAliasesEnabled', 'false'), ('CmsDesiredCount', '0')]:
            with self.subTest(parameter=key):
                original = deepcopy(self.state['stack']['Parameters'])
                self.set_parameter(key, value)
                with self.assertRaisesRegex(RuntimeError, 'Finish cutover/recovery locally'):
                    ci_common.discover()
                self.state['stack']['Parameters'] = original
        self.aws.assert_not_called()

    def test_failed_or_in_progress_stack_is_not_mutated(self):
        for status in ('UPDATE_IN_PROGRESS', 'UPDATE_FAILED', 'UPDATE_ROLLBACK_COMPLETE', 'ROLLBACK_COMPLETE'):
            with self.subTest(status=status):
                self.state['stack']['StackStatus'] = status
                with self.assertRaisesRegex(RuntimeError, 'healthy and idle'):
                    ci_common.discover()
        self.aws.assert_not_called()

    def test_cross_account_stack_and_ambiguous_database_are_rejected(self):
        original = self.state['stack']['StackId']
        self.state['stack']['StackId'] = original.replace('123456789012', '999999999999')
        with self.assertRaisesRegex(RuntimeError, 'account differs'):
            ci_common.discover()
        self.state['stack']['StackId'] = original
        self.state['resources'].append({'ResourceType': 'AWS::RDS::DBInstance', 'PhysicalResourceId': 'other-db'})
        with self.assertRaisesRegex(RuntimeError, 'exactly one stack-owned RDS'):
            ci_common.discover()

    def test_ecs_drift_and_unstable_service_are_rejected(self):
        baseline = deepcopy(self.state['service'])
        for change, message in [({'runningCount': 0}, 'running and stable'), ({'pendingCount': 1}, 'running and stable'),
                                ({'taskDefinition': 'unmanaged-revision'}, 'drifted')]:
            with self.subTest(change=change):
                self.state['service'] = {**baseline, **change}
                with self.assertRaisesRegex(RuntimeError, message):
                    ci_common.discover()

    def test_mismatched_image_mutable_tags_and_unversioned_media_are_rejected(self):
        container = self.state['definition']['containerDefinitions'][0]
        original = container['image']
        container['image'] = original + '-drifted'
        with self.assertRaisesRegex(RuntimeError, 'retained release image'):
            ci_common.discover()
        container['image'] = original
        self.repository['imageTagMutability'] = 'MUTABLE'
        with self.assertRaisesRegex(RuntimeError, 'Immutable ECR tags'):
            ci_common.discover()
        self.repository['imageTagMutability'] = 'IMMUTABLE'
        self.versioning.clear()
        with self.assertRaisesRegex(RuntimeError, 'media-versioning'):
            ci_common.discover()

    def test_current_cms_must_use_the_database_that_the_release_snapshots(self):
        container = self.state['definition']['containerDefinitions'][0]
        host = self.state['db_instance']['Endpoint']['Address']
        for env, secrets in [([{'name': 'DB_HOST', 'value': 'foreign.invalid'}], []),
                             ([{'name': 'DB_HOST', 'value': host}, {'name': 'DATABASE_URL', 'value': 'postgres://other.invalid/db'}], []),
                             ([{'name': 'DB_HOST', 'value': host}], [{'name': 'DATABASE_URL', 'valueFrom': 'opaque'}])]:
            with self.subTest(env=env, secrets=secrets):
                container.update(environment=env, secrets=secrets)
                with self.assertRaisesRegex(RuntimeError, 'snapshot target'):
                    ci_common.discover()
        self.assertTrue(all(c.args[1].startswith(('get-', 'list-', 'describe-')) for c in self.aws.call_args_list))

    def test_manual_install_without_ci_outputs_uses_exact_stack_owned_running_resources(self):
        current = self.state['stack']
        current['Parameters'] = []
        current['Outputs'] = []
        container = self.state['definition']['containerDefinitions'][0]
        container['environment'] = [{'name': 'CMS_PUBLIC_URL', 'value': self.state['out']['CmsUrl']}]
        container['image'] = self.state['registry'] + '/cms-repo@sha256:' + 'b' * 64
        result = ci_common.application_inventory(current, self.state['account'], 'TestStack', current['StackId'])
        self.assertEqual(result['out']['CmsTaskDefinitionArn'], self.state['service']['taskDefinition'])
        self.assertEqual(result['out']['CmsUrl'], self.state['out']['CmsUrl'])
        self.assertNotIn('CmsApplicationHash', result['out'])
        self.assertEqual([c.args[:2] for c in self.aws.call_args_list], [
            ('cloudformation', 'list-stack-resources'), ('ecs', 'describe-services'),
            ('ecs', 'describe-task-definition'), ('cloudfront', 'get-distribution')])
        self.assertEqual(self.aws.call_args_list[0].args[-1], current['StackId'])
        with self.assertRaises(ci_common.UpgradeRequired):
            ci_common.discover()

    def test_inventory_refuses_foreign_resources_recreated_stack_and_incomplete_cutover(self):
        original = deepcopy(self.state)
        for key, value in [('CmsServiceName', 'same-name-other-service'), ('SiteDistributionId', 'foreign'),
                           ('CmsMediaBucketName', 'foreign'), ('SiteBucketName', self.state['out']['CmsMediaBucketName'])]:
            with self.subTest(key=key):
                self.state = deepcopy(original)
                self.set_output(key, value)
                with self.assertRaises(RuntimeError):
                    ci_common.application_inventory(self.state['stack'], self.state['account'])
        self.state = original
        self.aws.reset_mock()
        with self.assertRaisesRegex(RuntimeError, 'ARN'):
            ci_common.application_inventory(self.state['stack'], self.state['account'], 'TestStack', 'recreated')
        self.aws.assert_not_called()
        self.distribution['DistributionConfig']['Aliases']['Items'].pop()
        with self.assertRaisesRegex(RuntimeError, 'both live site aliases'):
            ci_common.application_inventory(self.state['stack'], self.state['account'])

    def test_inventory_rejects_active_revision_owned_by_another_stack_and_other_registry(self):
        current = self.state['stack']
        current['Outputs'] = [row for row in current['Outputs'] if row['OutputKey'] not in ('CmsTaskFamily', 'CmsTaskDefinitionArn')]
        row = next(r for r in self.state['resources'] if r['ResourceType'] == 'AWS::ECS::TaskDefinition')
        row['PhysicalResourceId'] = 'other:2'
        with self.assertRaisesRegex(RuntimeError, 'drifted'):
            ci_common.application_inventory(current, self.state['account'])
        row['PhysicalResourceId'] = 'cms:2'
        self.state['definition']['containerDefinitions'][0]['image'] = '123456789013.dkr.ecr.us-east-1.amazonaws.com/cms-repo:manual'
        with self.assertRaisesRegex(RuntimeError, 'stack-owned ECR'):
            ci_common.application_inventory(current, self.state['account'])


class FingerprintTests(OfflineTest):
    def test_each_infrastructure_input_changes_the_fingerprint(self):
        # Actual hashing, not a copy of its algorithm; harmless docs must not block releases.
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            self.patch_object(deploy, 'ROOT', root)
            for name in ci_common.INFRA_FILES:
                path = root / name
                path.parent.mkdir(parents=True, exist_ok=True)
                path.write_text('original')
            original = ci_common.infra_hash()
            (root / 'README.md').write_text('Documentation update')
            self.assertEqual(ci_common.infra_hash(), original)
            for name in ci_common.INFRA_FILES:
                with self.subTest(name=name):
                    path = root / name
                    path.write_text('changed')
                    self.assertNotEqual(ci_common.infra_hash(), original)
                    path.write_text('original')
