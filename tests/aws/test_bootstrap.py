"""First bootstrap and rollout stay bound to the selected source and cloud resources."""
from copy import deepcopy
import hashlib
import json
from pathlib import Path
import tarfile
import tempfile
from types import SimpleNamespace
from unittest.mock import Mock

from support import OfflineTest, ci_common, deploy, fixture_state, load_script, release, site_release, static_fixture
import bootstrap
import bootstrap_github as github
import github_iam

artifact = load_script('release-artifact')


class BootstrapTests(OfflineTest):
    def test_existing_support_stack_must_match_all_three_bindings(self):
        state = fixture_state()
        stack_id = state['stack']['StackId']
        values = {'ApplicationStackId': stack_id, 'BusinessRepository': 'company/site',
                  'OidcSubject': 'repo:company@11/site@22:environment:production'}
        args = SimpleNamespace(roles_stack='ExampleSupport')
        self.aws.side_effect = None
        for key in values:
            wrong = {**values, key: 'unrelated'}
            self.aws.return_value = {'Stacks': [{'StackStatus': 'UPDATE_COMPLETE', 'Outputs': [
                {'OutputKey': k, 'OutputValue': v} for k, v in wrong.items()]}]}
            with self.subTest(key=key), self.assertRaisesRegex(RuntimeError, 'binding'):
                bootstrap.binding(args, stack_id, values['BusinessRepository'], values['OidcSubject'])
        self.assertTrue(all(c.args[:2] == ('cloudformation', 'describe-stacks') for c in self.aws.call_args_list))

    def test_bootstrap_upgrade_cannot_create_or_adopt_a_replaced_stack(self):
        original = fixture_state()['stack']
        self.patch_object(deploy, 'backup', return_value=(None, []))
        self.patch_object(deploy, 'stack', side_effect=[None, {**original, 'StackId': 'recreated'}])
        for case in ('missing', 'recreated'):
            with self.subTest(case=case), self.assertRaisesRegex(RuntimeError, 'identity changed'):
                deploy.deploy_cms('first-release', expected_stack_id=original['StackId'])
        self.aws.assert_not_called()
        self.run.assert_not_called()

    def test_workstation_checks_domain_sending_before_starting_a_task(self):
        self.aws.side_effect = [{'SendingEnabled': False}, {'DkimAttributes': {}}]
        task = self.patch_object(deploy, 'task')
        with self.assertRaisesRegex(RuntimeError, 'SES domain'):
            deploy.preflight_current_contact()
        task.assert_not_called()

    def test_shared_oidc_provider_is_reused_and_existing_audiences_retained(self):
        arn = 'arn:aws:iam::123456789012:oidc-provider/token.actions.githubusercontent.com'
        self.aws.side_effect = [{'Url': 'token.actions.githubusercontent.com', 'ClientIDList': ['other-app']}, {}]
        self.assertEqual(bootstrap.oidc_provider('123456789012'), arn)
        self.assertEqual(self.aws.call_args_list[-1].args, ('iam', 'add-client-id-to-open-id-connect-provider',
                         '--open-id-connect-provider-arn', arn, '--client-id', 'sts.amazonaws.com'))

    def test_existing_environment_with_tag_or_wildcard_is_not_silently_reused(self):
        gh = object.__new__(github.GitHub)
        for name, kind in [('main', 'tag'), ('*', 'branch')]:
            gh.repo = Mock(side_effect=[{'deployment_branch_policy': {'protected_branches': False, 'custom_branch_policies': True}},
                                        {'total_count': 1, 'branch_policies': [{'name': name, 'type': kind}]}])
            with self.subTest(name=name, kind=kind), self.assertRaisesRegex(RuntimeError, 'only branch main'):
                gh.environment('production')
            self.assertTrue(all('method' not in c.kwargs for c in gh.repo.call_args_list))

    def test_existing_repo_with_different_tree_is_never_seeded(self):
        gh = object.__new__(github.GitHub)
        gh.name = 'company/site'
        gh.git = Mock(return_value='a-totally-different-commit\trefs/heads/main')
        gh.repo = Mock(return_value={'tree': {'sha': 'unrelated-tree'}})
        with self.assertRaisesRegex(RuntimeError, 'differs'):
            gh.seed('reviewed-tree')
        self.assertEqual(gh.git.call_count, 1)
        self.assertEqual(gh.git.call_args.args[0], 'ls-remote')

    def test_existing_inspection_role_connects_without_rewriting_a_manual_support_stack(self):
        state = fixture_state()
        gh = Mock()
        gh.name = 'business/site'
        meta = {'full_name': gh.name, 'owner': {'id': 11}, 'id': 22}
        args = SimpleNamespace(account=state['account'], stack='TestStack', roles_stack='Support')
        support = {'StackId': 'existing', 'Outputs': [{'OutputKey': 'InspectRoleArn', 'OutputValue': 'bound-inspector'},
                                                       {'OutputKey': 'DeployRoleArn', 'OutputValue': 'established-deployer'}]}
        self.patch_object(bootstrap, 'binding', return_value=support)
        self.patch_object(bootstrap, 'oidc_provider', return_value='provider')
        roles = bootstrap.install_roles(args, state['stack']['StackId'], gh, meta, state, inventory_only=True)
        self.assertEqual(roles['roles'], {'InspectRoleArn': 'bound-inspector'})
        self.assertEqual({call.args[-1] for call in gh.variable.call_args_list}, {'production-inspect'})
        self.run.assert_not_called()
        self.aws.assert_not_called()

    def test_same_sha_completed_run_is_reused_and_skipped_required_job_rejected(self):
        sha, stack = 'a' * 40, 'stack-id'
        gh = Mock(name='github')
        gh.name = 'company/site'
        key = hashlib.sha256(f'{gh.name}|{stack}|{sha}|full'.encode()).hexdigest()[:24]
        title = 'Red Clover full bootstrap-' + key
        gh.cmd.return_value = json.dumps([{'workflow_runs': [{'id': 42, 'display_title': title}]}])
        gh.repo.side_effect = [{'head_sha': sha, 'head_branch': 'main', 'event': 'workflow_dispatch', 'display_title': title,
                                'status': 'completed', 'conclusion': 'success'},
                               {'jobs': [{'name': 'Validate', 'conclusion': 'skipped'}]}]
        with tempfile.TemporaryDirectory() as name:
            self.patch_object(bootstrap, 'WORK', Path(name))
            with self.assertRaisesRegex(RuntimeError, 'required jobs'):
                bootstrap.dispatch(gh, 'full', sha, stack)
        self.assertTrue(all('method' not in c.kwargs for c in gh.repo.call_args_list))

    def test_lost_dispatch_response_cannot_trigger_another_release(self):
        gh = Mock()
        gh.name = 'company/site'
        gh.cmd.return_value = '[{"workflow_runs":[]}]'
        sha = 'b' * 40
        gh.repo.side_effect = [{'object': {'sha': sha}}, OSError('connection closed after POST')]
        with tempfile.TemporaryDirectory() as name:
            self.patch_object(bootstrap, 'WORK', Path(name))
            with self.assertRaises(OSError):
                bootstrap.dispatch(gh, 'full', sha, 'stack')
            with self.assertRaisesRegex(RuntimeError, 'uncertain'):
                bootstrap.dispatch(gh, 'full', sha, 'stack')
        self.assertEqual([c.kwargs.get('method') for c in gh.repo.call_args_list], [None, 'POST'])

    def test_staged_admin_cannot_be_used_on_live_aliases(self):
        state = fixture_state()
        self.patch_object(deploy, 'stack', return_value=state['stack'])
        self.patch_object(deploy, 'outputs', return_value=state['out'])
        with self.assertRaisesRegex(RuntimeError, 'staged stack'):
            deploy.start_imported_admin(state['stack']['StackId'])
        self.aws.assert_not_called()

    def test_policy_splits_site_and_cms_and_scopes_cdk_version(self):
        state = fixture_state()
        sub = 'repo:business@1/site@2:environment:production'
        tmpl = github_iam.make_template(state, 'business/site', sub, 'provider', 'us-east-1')
        roles = tmpl['Resources']
        for name, suffix in [('GitHubInspectRole', '-inspect'), ('GitHubPublishRole', '-publish'), ('GitHubDeployRole', '')]:
            props = roles[name]['Properties']
            self.assertEqual(props['AssumeRolePolicyDocument']['Statement'][0]['Condition']['StringEquals']['token.actions.githubusercontent.com:sub'], sub + suffix)
            grants = json.dumps(props['Policies'])
            self.assertEqual('s3:PutObject' in grants, name == 'GitHubPublishRole')
            self.assertEqual('ecs:RunTask' in grants, name == 'GitHubDeployRole')
        cfn = roles['CloudFormationReleaseRole']['Properties']['Policies'][0]['PolicyDocument']['Statement']
        self.assertEqual([s['Resource'] for s in cfn if s['Action'] == 'ssm:GetParameters'],
                         ['arn:aws:ssm:us-east-1:123456789012:parameter/cdk-bootstrap/hnb659fds/version'])

    def test_auto_compares_deployed_state_and_manual_site_only_refuses_cms_drift(self):
        state = fixture_state()
        cms = self.patch_object(release, 'source_hash', return_value='b' * 64)
        self.assertEqual(release.select_mode('auto', state), 'full')
        with self.assertRaisesRegex(RuntimeError, 'full release'):
            release.select_mode('site-only', state)
        self.aws.assert_not_called()
        cms.return_value = state['params']['CmsApplicationHash']
        self.patch_object(site_release, 'fingerprint', return_value='c' * 64)
        self.aws.side_effect = [None, {'Metadata': {'source': 'c' * 64}}]
        self.assertEqual(release.select_mode('auto', state), 'site-only')
        self.assertEqual(release.select_mode('auto', state), 'unchanged')
        self.assertEqual(release.select_mode('site-only', state), 'site-only')

    def test_pending_task_visibility_retries_only_exact_revision_and_task(self):
        out = fixture_state()['out']
        arn, revision = 'task-one', out['CmsTaskDefinitionArn']
        done = {'taskArn': arn, 'taskDefinitionArn': revision, 'lastStatus': 'STOPPED'}
        self.aws.side_effect = [{'failures': [{'arn': arn, 'reason': 'MISSING'}]}, {'tasks': [done]}]
        self.patch_object(ci_common.time, 'sleep')
        self.assertEqual(ci_common.wait_task(out, arn, revision, 1800), done)
        self.assertTrue(all(c.args[-1] == arn and c.args[:2] == ('ecs', 'describe-tasks') for c in self.aws.call_args_list))
        self.aws.side_effect = [{'tasks': [{**done, 'taskDefinitionArn': 'other-revision'}]}]
        with self.assertRaisesRegex(RuntimeError, 'revision'):
            ci_common.wait_task(out, arn, revision, 1800)

    def test_drifted_service_cannot_launch_maintenance(self):
        state = fixture_state()
        self.patch_object(release, 'service', return_value={**state['service'], 'taskDefinition': 'drifted'})
        with self.assertRaisesRegex(RuntimeError, 'CloudFormation revision'):
            release.maintenance(state['out'], 'migrate')
        self.aws.assert_not_called()


class ExistingDeploymentTests(OfflineTest):
    def setUp(self):
        super().setUp()
        self.state = fixture_state()
        self.meta = {'full_name': 'business/site', 'owner': {'id': 11}, 'id': 22, 'private': True}
        self.gh = Mock()
        self.gh.name, self.gh.login = self.meta['full_name'], 'operator'
        self.gh.ensure_repo.return_value = self.meta
        self.gh.repo.return_value = self.meta
        self.gh.seed.return_value = self.gh.head.return_value = 'a' * 40
        self.patch_object(bootstrap, 'GitHub', return_value=self.gh)
        self.patch_object(bootstrap, 'configure')
        self.inventory = self.patch_object(bootstrap, 'live_target', return_value=self.state)
        self.roles = self.patch_object(bootstrap, 'install_roles', return_value={'inspectionRole': 'scoped'})
        self.patch_object(bootstrap, 'prepare_source', return_value='reviewed')
        self.patch_object(bootstrap, 'binding', return_value={})
        self.dispatch = self.patch_object(bootstrap, 'dispatch')
        self.upgrade = self.patch_object(bootstrap, 'upgrade')
        self.email = self.patch_object(deploy, 'setup_email')
        self.secret = self.patch_object(bootstrap, 'secret_arn')
        self.metadata = self.patch_object(deploy, 'verify_recaptcha_secret_metadata')
        self.health = self.patch_object(site_release, 'health')
        self.patch_object(ci_common, 'infra_hash', return_value='fingerprint')
        self.args = SimpleNamespace(repository='business/site', github_user=None, upstream=None, stack='TestStack', stack_id=None,
                                    account=self.state['account'], profile='offline', roles_stack='Support', visibility='private',
                                    apply=True, upgrade_stack=False, rollout=False, setup_email=False, recaptcha_site_key=None,
                                    recaptcha_project_id=None, recaptcha_api_key_secret_arn=None, recaptcha_min_score=None,
                                    recaptcha_secret_name=None, gtm_id=None, ga4_id=None)

    def legacy(self):
        self.state['stack']['Parameters'] = []
        self.state['stack']['Outputs'] = [row for row in self.state['stack']['Outputs']
                                          if row['OutputKey'] not in ('CiDeploymentContract', 'ApplicationInfraHash')]

    def modes(self):
        return [c.args[1] for c in self.dispatch.call_args_list]

    def test_normal_apply_attaches_manual_install_without_private_settings_or_app_updates(self):
        self.legacy()
        bootstrap.bootstrap(self.args)
        self.assertEqual(self.modes(), ['checks-only', 'inventory'])
        self.assertEqual(self.roles.call_args.kwargs, {'inventory_only': True})
        self.gh.protect.assert_called_once()
        for effect in (self.health, self.email, self.secret, self.metadata, self.upgrade, self.aws, self.run):
            effect.assert_not_called()

    def test_old_template_with_requested_rollout_completes_attachment_and_reports_pending(self):
        self.legacy()
        self.args.rollout = True
        with self.assertRaisesRegex(RuntimeError, 'Rollout is pending'):
            bootstrap.bootstrap(self.args)
        self.assertEqual(self.modes(), ['checks-only', 'inventory'])
        self.upgrade.assert_not_called()

    def test_plan_and_wrong_stack_are_read_only(self):
        self.legacy()
        self.args.apply = False
        bootstrap.bootstrap(self.args)
        self.args.apply = True
        self.inventory.side_effect = RuntimeError('wrong stack')
        with self.assertRaisesRegex(RuntimeError, 'wrong stack'):
            bootstrap.bootstrap(self.args)
        self.dispatch.assert_not_called()
        self.roles.assert_not_called()
        self.gh.ensure_repo.assert_not_called()

    def test_ready_existing_stack_uses_auto_rollout_and_skips_workstation_update(self):
        self.args.rollout = True
        self.args.upgrade_stack = True
        self.aws.side_effect = lambda service, *args: {'ecr': {'repositories': [{'imageTagMutability': 'IMMUTABLE'}]},
                                                      's3api': {'Status': 'Enabled'}, 'rds': {'DBInstances': [self.state['db_instance']]}}[service]
        bootstrap.bootstrap(self.args)
        self.assertEqual(self.modes(), ['checks-only', 'inspect', 'auto'])
        self.upgrade.assert_not_called()
        self.secret.assert_not_called()
        self.metadata.assert_not_called()
        self.run.assert_not_called()

    def test_approved_upgrade_reuses_existing_runtime_config_then_promotes_inspection_role(self):
        release = deepcopy(self.state)
        self.legacy()
        self.state['out'] = {k: v for k, v in self.state['out'].items() if k not in deploy.GOOGLE_PARAMETER_DEFAULTS}
        self.state['stack']['Outputs'] = [v for v in self.state['stack']['Outputs'] if v['OutputKey'] in self.state['out']]
        container = self.state['definition']['containerDefinitions'][0]
        container['environment'] = [{'name': 'RECAPTCHA_SITE_KEY', 'value': release['params']['RecaptchaSiteKey']},
                                    {'name': 'RECAPTCHA_PROJECT_ID', 'value': release['params']['RecaptchaProjectId']}]
        container['secrets'] = [{'name': 'RECAPTCHA_API_KEY', 'valueFrom': release['params']['RecaptchaApiKeySecretArn']}]
        self.inventory.side_effect = [self.state, self.state, release]
        self.args.upgrade_stack = self.args.rollout = True
        self.aws.side_effect = [{'repositories': [{'imageTagMutability': 'IMMUTABLE'}]}, {'Status': 'Enabled'}, {'DBInstances': [release['db_instance']]}]
        bootstrap.bootstrap(self.args)
        self.assertEqual(self.upgrade.call_args.args[2]['RecaptchaApiKeySecretArn'], release['params']['RecaptchaApiKeySecretArn'])
        self.assertEqual(self.upgrade.call_args.args[2]['RecaptchaSiteKey'], release['params']['RecaptchaSiteKey'])
        self.assertEqual(self.modes(), ['checks-only', 'inventory', 'inspect', 'auto'])
        self.secret.assert_not_called()

    def test_same_commit_after_manual_site_change_uses_a_fresh_rollout_receipt(self):
        self.args.rollout = True
        self.patch_object(bootstrap, 'source_hash', return_value=self.state['params']['CmsApplicationHash'])
        self.patch_object(site_release, 'fingerprint', return_value='b' * 64)
        marker = {'Metadata': {'source': 'b' * 64}}

        def read(service, operation, *args, **kwargs):
            return {('rds', 'describe-db-instances'): {'DBInstances': [self.state['db_instance']]}, ('s3api', 'head-object'): marker, ('s3api', 'get-bucket-versioning'): {'Status': 'Enabled'},
                    ('ecr', 'describe-repositories'): {'repositories': [{'imageTagMutability': 'IMMUTABLE'}]}}[(service, operation)]

        self.aws.side_effect = read
        bootstrap.bootstrap(self.args)
        first = self.dispatch.call_args.args
        bootstrap.bootstrap(self.args)
        self.assertEqual(self.dispatch.call_args.args, first)
        marker.clear()
        bootstrap.bootstrap(self.args)
        last = self.dispatch.call_args.args
        self.assertEqual(last[:4], first[:4])
        self.assertNotEqual(last[4], first[4])
        self.assertEqual(last[1], 'auto')

    def test_manual_stack_changing_during_checks_is_never_upgraded(self):
        self.legacy()
        changed = deepcopy(self.state)
        changed['stack']['LastUpdatedTime'] = 'newer'
        self.inventory.side_effect = [self.state, changed]
        self.args.upgrade_stack = True
        with self.assertRaisesRegex(RuntimeError, 'changed during GitHub setup'):
            bootstrap.bootstrap(self.args)
        self.roles.assert_not_called()
        self.upgrade.assert_not_called()

    def test_inventory_policy_and_existing_bound_roles_are_preserved(self):
        subject = bootstrap.oidc_subject(self.meta)
        tmpl = github_iam.inventory_template(self.state, self.gh.name, subject, 'provider')
        self.assertEqual(set(tmpl['Resources']), {'GitHubInspectRole'})
        props = tmpl['Resources']['GitHubInspectRole']['Properties']
        grants = props['Policies'][0]['PolicyDocument']['Statement']
        actions = {a for statement in grants for a in ([statement['Action']] if isinstance(statement['Action'], str) else statement['Action'])}
        self.assertEqual(actions, {'cloudformation:DescribeStacks', 'cloudformation:ListStackResources', 'ecs:DescribeServices',
                                   'ecs:DescribeTaskDefinition', 'cloudfront:GetDistribution'})
        self.assertEqual(props['AssumeRolePolicyDocument']['Statement'][0]['Condition']['StringEquals']['token.actions.githubusercontent.com:sub'], subject + '-inspect')
        old = {'Resources': {'GitHubDeployRole': {'original': True}}, 'Outputs': {'DeployRoleArn': {'Value': 'old'}}, 'Metadata': {'preserve': True}}
        support = {'StackId': 'bound-support-arn', 'Outputs': []}
        self.aws.side_effect = [{'TemplateBody': json.dumps(old)}, {'TemplateBody': tmpl}]
        expanded = bootstrap.role_template(self.state, self.gh.name, subject, 'provider', support, True)
        self.assertEqual(expanded['Resources']['GitHubDeployRole'], old['Resources']['GitHubDeployRole'])
        self.assertEqual(expanded['Outputs']['DeployRoleArn'], old['Outputs']['DeployRoleArn'])
        self.assertEqual(expanded['Metadata'], old['Metadata'])
        self.assertIn('GitHubInspectRole', expanded['Resources'])
        support['Outputs'] = [{'OutputKey': 'InspectRoleArn', 'OutputValue': 'existing'}]
        full = bootstrap.role_template(self.state, self.gh.name, subject, 'provider', support, False)
        self.assertEqual(full['Outputs']['InspectRoleArn'], tmpl['Outputs']['InspectRoleArn'])
        self.assertEqual(len(full['Resources']), 4)

    def test_rollout_receipt_requires_the_selected_job_graph(self):
        names = ('Build CMS image', 'Release CMS', 'Build public site', 'Publish and verify site')
        for selected, codes in [('unchanged', [False] * 4), ('site-only', [False, True, True, True]), ('full', [True] * 4)]:
            with self.subTest(selected=selected):
                step = {'name': 'Rollout decision ' + selected, 'conclusion': 'success'}
                jobs = [{'name': 'Validate', 'conclusion': 'success'}, {'name': 'Inspect production', 'conclusion': 'success', 'steps': [step]}]
                jobs += [{'name': name, 'conclusion': 'success' if success else 'skipped'} for name, success in zip(names, codes)]
                self.assertTrue(bootstrap.jobs_complete('auto', jobs))
                self.assertEqual(bootstrap.jobs_complete('inventory', jobs), selected == 'unchanged')
                self.assertFalse(bootstrap.jobs_complete('auto', jobs[:-1]))
                step['conclusion'] = 'skipped'
                self.assertFalse(bootstrap.jobs_complete('auto', jobs))


class ExistingStackChangeSetTests(OfflineTest):
    def setUp(self):
        super().setUp()
        self.state = fixture_state()
        self.stack_id = self.state['stack']['StackId']
        self.arn = self.stack_id.split(':stack/')[0] + ':changeSet/upgrade/unique'
        self.changes = [{'ResourceChange': {'ResourceType': 'AWS::ECS::TaskDefinition', 'Action': 'Modify', 'Replacement': 'True'}}]
        self.response = {'StackId': self.stack_id, 'ChangeSetName': 'upgrade', 'ChangeSetId': self.arn,
                         'Status': 'CREATE_COMPLETE', 'ExecutionStatus': 'AVAILABLE', 'Changes': self.changes}

    def test_removal_replacement_and_unknown_effect_stop_before_maintenance(self):
        self.aws.side_effect = None
        self.aws.return_value = self.response
        self.assertEqual(deploy.checked_change_set(self.stack_id, 'upgrade'), self.arn)
        change = self.changes[0]['ResourceChange']
        for kind in ('AWS::RDS::DBInstance', 'AWS::S3::Bucket', 'AWS::ECR::Repository', 'AWS::CloudFront::Distribution', 'AWS::SecretsManager::Secret'):
            for action, replacement in [('Remove', 'False'), ('Modify', 'True'), ('Modify', 'Conditional'), ('Modify', None)]:
                with self.subTest(kind=kind, action=action, replacement=replacement):
                    change.update(ResourceType=kind, Action=action, Replacement=replacement)
                    with self.assertRaisesRegex(RuntimeError, 'separate migration'):
                        deploy.execute_cms_change(self.stack_id, self.arn, 'candidate', 0, 'b' * 64)
        self.assertTrue(all(c.args[:2] == ('cloudformation', 'describe-change-set') for c in self.aws.call_args_list))
        self.run.assert_not_called()

    def test_only_the_reviewed_available_change_set_on_the_same_stack_can_execute(self):
        self.aws.side_effect = None
        for diff in ({'StackId': 'different'}, {'ChangeSetId': 'other'}, {'ExecutionStatus': 'OBSOLETE'},
                     {'Status': 'FAILED'}, {'Changes': []}):
            self.aws.return_value = {**self.response, **diff}
            with self.subTest(diff=diff), self.assertRaisesRegex(RuntimeError, 'unavailable'):
                deploy.execute_cms_change(self.stack_id, self.arn, 'candidate', 0, 'b' * 64)
        self.aws.reset_mock()
        self.aws.side_effect = [self.response, {}, {}]
        self.patch_object(deploy, 'stack', return_value=self.state['stack'])
        params = self.state['params']
        deploy.execute_cms_change(self.stack_id, self.arn, params['CmsImageTag'], 1, params['CmsApplicationHash'])
        self.assertEqual(self.aws.call_args_list[1].args, ('cloudformation', 'execute-change-set', '--stack-name', self.stack_id,
                         '--change-set-name', self.arn, '--disable-rollback'))
        self.aws.side_effect = [self.response, {}, {}]
        with self.assertRaisesRegex(RuntimeError, 'has not confirmed'):
            deploy.execute_cms_change(self.stack_id, self.arn, 'wrong-image', 0, 'c' * 64)

    def test_missing_stack_and_extra_database_cannot_start_a_bootstrap_update(self):
        self.patch_object(deploy, 'stack', return_value=None)
        with self.assertRaisesRegex(RuntimeError, 'pinned application'):
            deploy.prepare_cms_change(self.stack_id, 'candidate', 0, {}, 'a' * 64, {})
        self.aws.assert_not_called()
        self.run.assert_not_called()
        self.changes[0]['ResourceChange'] = {'Action': 'Add', 'ResourceType': 'AWS::RDS::DBInstance', 'LogicalResourceId': 'SecondDatabase'}
        self.aws.side_effect = [self.response]
        with self.assertRaisesRegex(RuntimeError, 'additional'):
            deploy.checked_change_set(self.stack_id, self.arn)

    def test_workstation_upgrade_checks_the_actual_proposed_update_before_touching_the_old_service(self):
        self.patch_object(deploy, 'STACK', 'TestStack')
        self.patch_object(deploy, 'stack', return_value=self.state['stack'])
        original = [{**r, 'LogicalResourceId': 'Fixture' + str(i)} for i, r in enumerate(self.state['resources'])]
        self.patch_object(deploy, 'owned_resources', return_value=original)
        self.patch_object(deploy, 'backup', return_value=(Path('offline'), []))
        self.patch_object(deploy, 'save')
        self.patch_object(deploy, 'verify_recaptcha_secret_metadata')
        self.patch_object(deploy, 'site_alias_inventory', return_value=[])
        self.patch_object(deploy, 'source_hash', return_value='a' * 64)
        cdk = self.patch_object(deploy, 'cdk')
        before_writers = self.patch_object(deploy, 'preflight_current_contact')
        snapshot = self.patch_object(deploy, 'snapshot_databases')

        def aws(service, operation, *args, **kwargs):
            if operation == 'describe-change-set':
                return {**self.response, 'ChangeSetName': args[-1], 'Changes': [{'ResourceChange': {
                    'Action': 'Modify', 'Replacement': 'Conditional', 'ResourceType': 'AWS::RDS::DBInstance', 'LogicalResourceId': 'LiveDatabase'}}]}
            return {('rds', 'describe-db-instances'): {'DBInstances': [self.state['db_instance']]},
                    ('cloudformation', 'get-template'): {}, ('ecs', 'describe-services'): {'services': [self.state['service']]},
                    ('ecs', 'describe-task-definition'): {'taskDefinition': self.state['definition']},
                    ('cloudfront', 'get-distribution'): {'Distribution': {'DistributionConfig': {
                        'Enabled': True, 'Aliases': {'Items': [deploy.DOMAIN, 'www.' + deploy.DOMAIN]}}}}}[(service, operation)]

        self.aws.side_effect = aws
        with self.assertRaisesRegex(RuntimeError, 'LiveDatabase'):
            deploy.deploy_cms('candidate', expected_stack_id=self.stack_id)
        self.assertEqual(cdk.call_count, 1)
        self.assertTrue(cdk.call_args.kwargs['change_set'].startswith('red-clover-bootstrap-'))
        before_writers.assert_not_called()
        snapshot.assert_not_called()
        self.run.assert_not_called()

    def test_bootstrap_upgrade_keeps_installed_cpu_and_admin_gate_if_unparameterized(self):
        self.state['stack']['Parameters'] = []
        self.state['definition']['cpu'] = '512'
        self.state['definition']['containerDefinitions'][0]['environment'] = [{'name': 'CMS_ADMIN_GATE_ENABLED', 'value': 'true'}]
        runtime = deploy.installed_runtime(self.state)
        self.assertEqual(runtime, {'CmsCpu': '512', 'CmsAdminMfaEnabled': 'true'})
        self.patch_object(deploy, 'stack', return_value=self.state['stack'])
        self.run.side_effect = None
        deploy.cdk('deploy', 'tag', count=0, runtime=runtime, change_set='reviewed')
        command = self.run.call_args.args[0]
        self.assertIn('--method=prepare-change-set', command)
        self.assertIn('reviewed', command)
        for key, value in runtime.items():
            self.assertIn(deploy.STACK + ':' + key + '=' + value, command)
        self.state['definition']['memory'] = '4096'
        with self.assertRaisesRegex(RuntimeError, 'sizing'):
            deploy.installed_runtime(self.state)


class SiteArtifactTests(OfflineTest):
    def test_home_form_does_not_satisfy_the_contact_route(self):
        out = fixture_state()['out']
        with tempfile.TemporaryDirectory() as name:
            dist = static_fixture(Path(name), out)
            contact = dist / 'contact-us/index.html'
            (dist / 'index.html').write_text(contact.read_text())
            contact.write_text('<form data-contact-form></form><form action="' + out['CmsUrl'] + '/api/contact"></form>')
            with self.assertRaisesRegex(RuntimeError, '/contact-us'):
                site_release.validate(dist, site_release.public_config(out))

    def test_wrong_cdn_bytes_prevent_release_marker(self):
        out = fixture_state()['out']
        with tempfile.TemporaryDirectory() as name:
            dist = static_fixture(Path(name), out)
            self.run.side_effect = None
            self.aws.side_effect = [{'Invalidation': {'Id': 'inv'}}, {}]
            request = self.patch_object(site_release, 'read_response', return_value=b'old release')
            self.patch_object(site_release.time, 'sleep')
            with self.assertRaisesRegex(RuntimeError, 'verification failed'):
                site_release.upload(out, dist, 'https://' + deploy.DOMAIN)
            self.assertEqual(request.call_count, 5)
            self.assertTrue(all(c.args[0] != 's3api' for c in self.aws.call_args_list))

    def test_smoke_verifies_all_four_public_objects(self):
        out = fixture_state()['out']
        with tempfile.TemporaryDirectory() as name:
            dist = static_fixture(Path(name), out)
            paths = site_release.validate(dist, site_release.public_config(out))
            http = self.patch_object(site_release, 'read_response', side_effect=[p.read_bytes() for p in paths.values()])
            site_release.smoke('https://' + deploy.DOMAIN, paths)
            self.assertEqual([c.args[0].removeprefix('https://' + deploy.DOMAIN) for c in http.call_args_list],
                             ['/', '/contact-us', '/sitemap-index.xml', '/_astro/entry.abc.css'])

    def test_health_needs_boolean_true_from_the_exact_url(self):
        out = fixture_state()['out']
        req = self.patch_object(site_release, 'read_response', return_value=b'{"ok":false}')
        with self.assertRaisesRegex(RuntimeError, 'health'):
            site_release.health(out)
        self.assertEqual(req.call_args.args[0], out['CmsUrl'] + '/api/health')

    def test_unpack_allows_only_regular_files_inside_new_destination(self):
        with tempfile.TemporaryDirectory() as name:
            root = Path(name)
            for idx, bad in enumerate(('../outside', '/absolute', 'link')):
                archive = root / f'bad{idx}.gz'
                with tarfile.open(archive, 'w:gz') as tar:
                    info = tarfile.TarInfo(bad)
                    if bad == 'link':
                        info.type = tarfile.SYMTYPE
                        info.linkname = '../outside'
                    tar.addfile(info)
                with self.assertRaisesRegex(ValueError, 'Unexpected entry'):
                    artifact.unpack(archive, root / f'out{idx}')
            self.assertFalse((root / 'outside').exists())

