"""Exercise release ordering and failure handling without AWS, Docker or a database."""
from copy import deepcopy
import io
import json
import os
from pathlib import Path
import tempfile
from types import SimpleNamespace
from unittest.mock import Mock, patch

from support import OfflineTest, deploy, fixture_state, release, ci_common, site_release, static_fixture


class ReleaseFlowTests(OfflineTest):
    def setUp(self):
        super().setUp()
        self.state = fixture_state()
        self.events = []
        environment = {'GITHUB_ACTIONS': 'true', 'GITHUB_EVENT_NAME': 'push', 'GITHUB_REF': 'refs/heads/main',
                       'GITHUB_REPOSITORY': 'business/site', 'CICD_REPOSITORY': 'business/site',
                       'GITHUB_SHA': 'a' * 40, 'GITHUB_RUN_ID': '123', 'GITHUB_RUN_ATTEMPT': '1',
                       'AWS_STACK_NAME': 'TestStack', 'AWS_REGION': 'us-east-1', 'AWS_ACCOUNT_ID': self.state['account'],
                       'AWS_STACK_ID': self.state['stack']['StackId'], 'EXPECTED_CMS_TAG': 'previous',
                       'AWS_EXPECTED_ROLE_ARN': 'arn:aws:iam::123456789012:role/deploy', 'AWS_CFN_RELEASE_ROLE_ARN': 'arn:aws:iam::123456789012:role/release'}
        self.enter(patch.dict(os.environ, environment, clear=True))
        self.patch('sys.argv', ['ci-release.py', '--phase', 'cms', '--mode', 'full'])
        self.configure = self.patch_object(release, 'configure')
        self.discover = self.patch_object(release, 'discover', return_value=self.state)
        self.patch_object(release, 'note')
        self.update = self.patch_object(release, 'update', side_effect=lambda state, tag, count, role: self.events.append('stop' if count == 0 else 'start'))
        self.no_tasks = self.patch_object(release, 'assert_no_tasks', side_effect=lambda out: self.events.append('writers-stopped'))
        self.snapshot = self.patch_object(release, 'snapshot', side_effect=lambda state: self.events.append('snapshot'))
        self.maintenance = self.patch_object(release, 'maintenance', side_effect=lambda out, script, **kwargs: self.events.append(script))
        self.emit = self.patch_object(release, 'emit')
        self.health = self.patch_object(site_release, 'health', side_effect=lambda out: self.events.append('health'))
        self.patch_object(release, 'source_hash', return_value='a' * 64)
        self.patch_object(release, 'service', return_value=self.state['service'])
        self.patch_object(deploy, 'outputs', return_value=self.state['out'])
        self.identity = {'Account': self.state['account'], 'Arn': 'arn:aws:sts::123456789012:assumed-role/deploy/gh-123-1'}
        self.aws.side_effect = [self.identity, None, {'imageDetails': [{'imageDigest': 'sha256:example'}]}]
        self.run.side_effect = lambda *args, **kwargs: SimpleNamespace(stdout='fake-password')
        self.patch('subprocess.run', return_value=SimpleNamespace(returncode=0))
        response = Mock(status=200)
        self.patch('urllib.request.urlopen', return_value=Mock(__enter__=Mock(return_value=response), __exit__=Mock(return_value=False)))

    def enter(self, context):
        result = context.__enter__()
        self.addCleanup(context.__exit__, None, None, None)
        return result

    def test_inventory_only_allows_inspection_and_skips_health_and_release_discovery(self):
        self.patch('sys.argv', ['ci-release.py', '--phase', 'inspect', '--mode', 'inventory'])
        self.patch_object(release, 'healthy_stack', return_value=self.state['stack'])
        inventory = self.patch_object(release, 'application_inventory', return_value=self.state)
        release.main()
        inventory.assert_called_once_with(self.state['stack'], self.state['account'], 'TestStack', self.state['stack']['StackId'])
        self.emit.assert_called_once_with('mode', 'inventory')
        self.health.assert_not_called()
        self.discover.assert_not_called()
        for phase in ('publish', 'cms', 'identity'):
            with self.subTest(phase=phase):
                self.aws.side_effect = [self.identity]
                with patch('sys.argv', ['ci-release.py', '--phase', phase, '--mode', 'inventory']), self.assertRaisesRegex(RuntimeError, 'only in the inspection phase'):
                    release.main()
        self.assertEqual(inventory.call_count, 1)
        self.update.assert_not_called()
        self.run.assert_not_called()

    def test_full_release_stops_writers_then_snapshots_migrates_checks_and_publishes(self):
        release.main()
        self.assertEqual(self.events, ['contact:check', 'stop', 'writers-stopped', 'snapshot', 'migrate', 'contact:check', 'start', 'health'])
        self.assertEqual([c.kwargs for c in self.maintenance.call_args_list], [{}, {'stopped': True}, {'stopped': True}])

    def test_site_only_checks_delivery_configuration_without_stopping_or_migrating(self):
        self.patch('sys.argv', ['ci-release.py', '--phase', 'cms', '--mode', 'site-only'])
        release.main()
        self.assertEqual(self.events, ['contact:check', 'health'])
        self.aws.assert_called_once_with('sts', 'get-caller-identity')
        self.run.assert_not_called()

    def test_wrong_repository_event_or_branch_stops_before_aws_discovery(self):
        for key, value in [('GITHUB_REPOSITORY', 'personal/site'), ('GITHUB_EVENT_NAME', 'pull_request'),
                           ('GITHUB_REF', 'refs/heads/feature'), ('GITHUB_ACTIONS', 'false'), ('GITHUB_SHA', 'invalid')]:
            with self.subTest(key=key), patch.dict(os.environ, {key: value}):
                with self.assertRaises(RuntimeError):
                    release.main()
        self.configure.assert_not_called()
        self.discover.assert_not_called()
        self.run.assert_not_called()

    def test_wrong_account_or_cross_account_role_stops_before_image_upload(self):
        for key, value in [('AWS_ACCOUNT_ID', '999999999999'), ('AWS_CFN_RELEASE_ROLE_ARN', 'arn:aws:iam::999999999999:role/release')]:
            with self.subTest(key=key), patch.dict(os.environ, {key: value}):
                self.aws.side_effect = [self.identity]
                with self.assertRaises(RuntimeError):
                    release.main()
        self.run.assert_not_called()
        self.update.assert_not_called()

    def test_concurrent_production_change_stops_before_service_mutation(self):
        changed = deepcopy(self.state)
        changed['params']['CmsImageTag'] = 'someone-elses-release'
        self.discover.side_effect = [self.state, changed]
        with self.assertRaisesRegex(RuntimeError, 'changed during preparation'):
            release.main()
        self.update.assert_not_called()
        self.snapshot.assert_not_called()

    def test_existing_immutable_tag_is_not_overwritten(self):
        self.aws.side_effect = [self.identity, {'imageDetails': [{}]}]
        with self.assertRaisesRegex(RuntimeError, 'tag already exists'):
            release.main()
        self.run.assert_not_called()
        self.update.assert_not_called()

    def test_snapshot_failure_never_migrates_or_restarts(self):
        self.snapshot.side_effect = RuntimeError('snapshot unavailable')
        with self.assertRaisesRegex(RuntimeError, 'snapshot unavailable'):
            release.main()
        self.assertEqual(self.events, ['contact:check', 'stop', 'writers-stopped'])
        self.maintenance.assert_called_once_with(self.state['out'], 'contact:check')
        self.health.assert_not_called()

    def test_failed_migration_never_restarts_old_or_new_code_or_publishes(self):
        def fail_migration(out, script, **kwargs):
            if script == 'migrate':
                raise RuntimeError('migration failed')
            self.events.append(script)
        self.maintenance.side_effect = fail_migration
        with self.assertRaisesRegex(RuntimeError, 'migration failed'):
            release.main()
        self.assertEqual(self.events, ['contact:check', 'stop', 'writers-stopped', 'snapshot'])
        self.assertEqual(self.update.call_count, 1)
        self.health.assert_not_called()


class ReleaseBoundaryTests(OfflineTest):
    def test_update_preserves_template_and_every_unrelated_parameter(self):
        state = fixture_state()
        self.patch_object(release, 'source_hash', return_value='b' * 64)
        updated = deepcopy(state['stack'])
        for parameter in updated['Parameters']:
            if parameter['ParameterKey'] in ('CmsImageTag', 'CmsDesiredCount', 'CmsApplicationHash'):
                parameter['ParameterValue'] = {'CmsImageTag': 'new-tag', 'CmsDesiredCount': '0', 'CmsApplicationHash': 'b' * 64}[parameter['ParameterKey']]
        self.patch_object(deploy, 'stack', side_effect=[state['stack'], state['stack'], updated])
        sleep = self.patch_object(release.time, 'sleep')
        self.aws.side_effect = None
        release.update(state, 'new-tag', 0, 'arn:aws:iam::123456789012:role/release')
        args = self.aws.call_args.args
        self.assertIn('--use-previous-template', args)
        self.assertIn('--disable-rollback', args)
        params = json.loads(args[args.index('--parameters') + 1])
        self.assertEqual({p['ParameterKey']: p for p in params}, {
            'CmsImageTag': {'ParameterKey': 'CmsImageTag', 'ParameterValue': 'new-tag'},
            'CmsDesiredCount': {'ParameterKey': 'CmsDesiredCount', 'ParameterValue': '0'},
            'CmsApplicationHash': {'ParameterKey': 'CmsApplicationHash', 'ParameterValue': 'b' * 64},
            **{key: {'ParameterKey': key, 'UsePreviousValue': True} for key in state['params'] if key not in ('CmsImageTag', 'CmsDesiredCount', 'CmsApplicationHash')},
        })
        sleep.assert_called_once()  # A stale UPDATE_COMPLETE must not be accepted.

    def test_update_rejects_changed_stack_identity_before_mutation(self):
        state = fixture_state()
        other = {**state['stack'], 'StackId': state['stack']['StackId'] + '-other'}
        self.patch_object(deploy, 'stack', return_value=other)
        with self.assertRaisesRegex(RuntimeError, 'identity/status changed'):
            release.update(state, 'new-tag', 0, 'role')
        self.aws.assert_not_called()

    def test_possible_writers_must_all_be_observed_stopped(self):
        out = fixture_state()['out']
        self.patch_object(ci_common, 'service', return_value={'desiredCount': 0, 'runningCount': 0, 'pendingCount': 0})
        for observation in ({'tasks': []}, {'tasks': [{'taskArn': 'task-1', 'lastStatus': 'RUNNING'}]},
                            {'tasks': [{'taskArn': 'other-task', 'lastStatus': 'STOPPED'}]}, {'failures': [{'arn': 'task-1'}]}):
            with self.subTest(observation=observation):
                self.aws.side_effect = [{'taskArns': ['task-1']}, observation]
                with self.assertRaisesRegex(RuntimeError, 'incomplete|running/draining'):
                    release.assert_no_tasks(out)
        self.aws.side_effect = [{'taskArns': ['task-1']}, {'tasks': [{'taskArn': 'task-1', 'lastStatus': 'STOPPED'}]}, {'taskArns': []}]
        release.assert_no_tasks(out)

    def test_service_writer_blocks_snapshot_readiness_without_other_aws_calls(self):
        self.patch_object(ci_common, 'service', return_value={'desiredCount': 0, 'runningCount': 1, 'pendingCount': 0})
        with self.assertRaisesRegex(RuntimeError, 'writers have not stopped'):
            release.assert_no_tasks(fixture_state()['out'])
        self.aws.assert_not_called()

    def test_snapshot_waits_for_the_exact_new_snapshot(self):
        self.patch_object(release, 'note')
        self.aws.side_effect = None
        with patch.dict(os.environ, {'GITHUB_RUN_ID': '123', 'GITHUB_RUN_ATTEMPT': '2'}):
            release.snapshot(fixture_state())
        self.assertEqual(self.aws.call_args_list[0].args, ('rds', 'create-db-snapshot', '--db-instance-identifier', 'project-db', '--db-snapshot-identifier', 'rc-gh-123-2'))
        self.assertEqual(self.aws.call_args_list[1].args, ('rds', 'wait', 'db-snapshot-available', '--db-snapshot-identifier', 'rc-gh-123-2'))

    def test_maintenance_failure_is_not_success_and_command_has_no_exec_shell(self):
        state = fixture_state()
        self.patch_object(release, 'service', return_value=state['service'])
        self.patch_object(release, 'assert_no_tasks')
        self.patch_object(release, 'note')
        self.aws.side_effect = [{'tasks': [{'taskArn': 'migration-task'}]}, {'tasks': [{'taskArn': 'migration-task', 'taskDefinitionArn': state['out']['CmsTaskDefinitionArn'], 'lastStatus': 'STOPPED', 'containers': [{'name': 'CmsContainer', 'exitCode': 1}]}]}]
        with patch.dict(os.environ, {'GITHUB_RUN_ID': '123', 'GITHUB_RUN_ATTEMPT': '1'}):
            with self.assertRaisesRegex(RuntimeError, 'migrate failed'):
                release.maintenance(state['out'], 'migrate', stopped=True)
        args = self.aws.call_args_list[0].args
        self.assertIn('--no-enable-execute-command', args)
        override = json.loads(args[args.index('--overrides') + 1])['containerOverrides'][0]
        self.assertEqual(override['command'], ['pnpm', '--filter', '@red-clover/cms', 'migrate'])
        self.assertIn({'name': 'CMS_DB_STATEMENT_TIMEOUT_MS', 'value': '0'}, override['environment'])

    def test_failed_static_build_cannot_upload_or_invalidate(self):
        response = io.BytesIO(b'{"docs":[{"id":1}]}')
        self.patch('urllib.request.urlopen', return_value=response)
        self.run.side_effect = RuntimeError('build failed')
        with self.assertRaisesRegex(RuntimeError, 'build failed'):
            site_release.build(site_release.public_config(fixture_state()['out']))
        self.assertEqual(self.run.call_count, 1)
        self.aws.assert_not_called()

    def test_publishing_keeps_old_hashed_assets_and_uploads_them_before_html(self):
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            out = fixture_state()['out']
            dist = static_fixture(root, out)
            self.patch_object(deploy, 'ROOT', root)
            self.patch_object(site_release, 'smoke')
            self.patch_object(site_release, 'fingerprint', return_value='b' * 64)
            self.run.side_effect = None
            self.aws.side_effect = [{'Invalidation': {'Id': 'invalidate-1'}}, {}, {}]
            site_release.build(site_release.public_config(out))
            site_release.upload(out, dist, 'https://' + deploy.DOMAIN)
        commands = [call.args[0] for call in self.run.call_args_list]
        self.assertEqual(commands[0], ['pnpm', 'build:site'])
        self.assertNotIn('--delete', commands[1])
        self.assertTrue(commands[1][3].endswith('/_astro/'))
        self.assertIn('--delete', commands[2])
        self.assertEqual(commands[2][commands[2].index('--exclude') + 1], '_astro/*')
        self.assertEqual(self.run.call_args_list[0].kwargs['env']['CMS_REQUIRED'], 'true')
