"""Google configuration must survive releases without leaking a private API key."""
from copy import deepcopy
import io
from pathlib import Path
import tempfile

from support import OfflineTest, ci_common, deploy, fixture_state, site_release, static_fixture


class GoogleConfigurationTests(OfflineTest):
    def test_parameters_preserve_settings_and_allow_only_explicit_replacements(self):
        state = fixture_state()
        retained = deploy.google_parameters(state['stack'])
        self.assertEqual(retained, {key: state['params'][key] for key in deploy.GOOGLE_PARAMETER_DEFAULTS})
        changed = deploy.google_parameters(state['stack'], {'RecaptchaMinScore': '0.7', 'GoogleTagManagerId': '', 'GoogleAnalyticsMeasurementId': ''})
        self.assertEqual(changed['RecaptchaSiteKey'], retained['RecaptchaSiteKey'])
        self.assertEqual(changed['RecaptchaApiKeySecretArn'], retained['RecaptchaApiKeySecretArn'])
        self.assertEqual(changed['RecaptchaMinScore'], '0.7')
        self.assertEqual(changed['GoogleTagManagerId'], '')
        self.aws.assert_not_called()

    def test_partial_or_malformed_keys_and_thresholds_are_refused(self):
        state = fixture_state()
        cases = [
            {'RecaptchaSiteKey': '<script>bad key</script>'},
            {'RecaptchaProjectId': 'https://console.cloud.google.com/project'},
            {'RecaptchaApiKeySecretArn': 'private-api-key-is-not-an-arn'},
            {'RecaptchaSiteKey': ''}, {'GoogleTagManagerId': ''},
            {'GoogleAnalyticsMeasurementId': 'https://analytics.google.com'},
            {'RecaptchaMinScore': '0'}, {'RecaptchaMinScore': '0.000'}, {'RecaptchaMinScore': '0.099'},
            {'RecaptchaMinScore': '1.1'}, {'RecaptchaMinScore': 'NaN'},
        ]
        for override in cases:
            with self.subTest(override=override), self.assertRaises(RuntimeError):
                deploy.google_parameters(state['stack'], override)
        self.assertEqual(deploy.google_parameters()['RecaptchaSiteKey'], '')
        with self.assertRaisesRegex(RuntimeError, 'Production contact requires'):
            deploy.google_parameters(require_recaptcha=True)
        self.aws.assert_not_called()

    def test_every_cdk_count_image_update_explicitly_preserves_google_configuration(self):
        state = fixture_state()
        self.patch_object(deploy, 'stack', return_value=state['stack'])
        self.patch_object(deploy, 'STACK', 'TestStack')
        self.run.side_effect = None
        deploy.cdk('deploy', 'next-release', count=0)
        command = self.run.call_args.args[0]
        parameters = [command[index + 1] for index, item in enumerate(command) if item == '--parameters']
        for key in deploy.GOOGLE_PARAMETER_DEFAULTS:
            self.assertIn(f'TestStack:{key}={state["params"][key]}', parameters)
        self.assertIn('TestStack:CmsDesiredCount=0', parameters)
        self.aws.assert_not_called()

    def test_pending_empty_configuration_cannot_start_a_production_service(self):
        state = fixture_state()
        state['stack']['Parameters'] = [item for item in state['stack']['Parameters'] if item['ParameterKey'] not in deploy.GOOGLE_PARAMETER_DEFAULTS]
        self.patch_object(deploy, 'stack', return_value=state['stack'])
        with self.assertRaisesRegex(RuntimeError, 'Production contact requires'):
            deploy.cdk('deploy', 'next-release', count=1)
        self.run.assert_not_called()
        self.aws.assert_not_called()

    def test_secret_validation_reads_only_scoped_metadata_never_key_material(self):
        state = fixture_state()
        settings = deploy.google_parameters(state['stack'])
        arn = settings['RecaptchaApiKeySecretArn']
        self.aws.side_effect = None
        self.aws.return_value = {'ARN': arn, 'VersionIdsToStages': {'version-1': ['AWSCURRENT']}}
        deploy.verify_recaptcha_secret_metadata(settings, state['account'])
        self.aws.assert_called_once_with('secretsmanager', 'describe-secret', '--secret-id', arn)
        for change in [{'ARN': arn + '-other'}, {'DeletedDate': 'now'}, {'VersionIdsToStages': {}}, {'KmsKeyId': 'customer-managed-key'}]:
            with self.subTest(change=change):
                self.aws.return_value = {'ARN': arn, 'VersionIdsToStages': {'version-1': ['AWSCURRENT']}, **change}
                with self.assertRaises(RuntimeError):
                    deploy.verify_recaptcha_secret_metadata(settings, state['account'])
        self.aws.reset_mock()
        with self.assertRaisesRegex(RuntimeError, 'selected AWS account and region'):
            deploy.verify_recaptcha_secret_metadata(settings, '999999999999')
        self.aws.assert_not_called()

    def test_publication_uses_selected_stack_ids_and_removes_private_verifier_credentials(self):
        state = fixture_state()
        self.patch_object(deploy, 'ENV', {'PUBLIC_GTM_ID': 'GTM-WRONG', 'PUBLIC_RECAPTCHA_SITE_KEY': 'wrong-key',
                                        'PUBLIC_GA4_MEASUREMENT_ID': 'G-WRONG', 'RECAPTCHA_API_KEY': 'private-value',
                                        'RECAPTCHA_SECRET_KEY': 'old-private-value', 'AWS_SESSION_TOKEN': 'private', 'ACTIONS_ID_TOKEN_REQUEST_TOKEN': 'private'})
        env = deploy.site_build_environment(state['out'])
        self.assertEqual(env['PUBLIC_RECAPTCHA_SITE_KEY'], state['params']['RecaptchaSiteKey'])
        self.assertEqual(env['PUBLIC_GTM_ID'], state['params']['GoogleTagManagerId'])
        self.assertEqual(env['PUBLIC_GA4_MEASUREMENT_ID'], state['params']['GoogleAnalyticsMeasurementId'])
        self.assertEqual(env['PUBLIC_SITE_URL'], 'https://redcloversoftware.ca')
        self.assertEqual(env['CMS_REQUIRED'], 'true')
        self.assertNotIn('RECAPTCHA_API_KEY', env)
        self.assertNotIn('RECAPTCHA_SECRET_KEY', env)
        self.assertNotIn('RecaptchaApiKeySecretArn', env)
        self.assertNotIn('AWS_SESSION_TOKEN', env)
        self.assertNotIn('ACTIONS_ID_TOKEN_REQUEST_TOKEN', env)
        disabled = {**state['out'], 'GoogleTagManagerId': '', 'GoogleAnalyticsMeasurementId': ''}
        self.assertEqual(deploy.site_build_environment(disabled)['PUBLIC_GTM_ID'], '')

    def test_unconfigured_production_publication_stops_before_cms_request_or_build(self):
        out = fixture_state()['out']
        for key in ('RecaptchaSiteKey', 'RecaptchaProjectId', 'RecaptchaApiKeySecretArn'):
            out[key] = ''
        with self.assertRaisesRegex(RuntimeError, 'Production contact requires'):
            site_release.public_config(out)
        self.run.assert_not_called()
        self.aws.assert_not_called()

    def test_local_publishing_passes_the_same_selected_public_configuration(self):
        state = fixture_state()
        with tempfile.TemporaryDirectory() as directory:
            root = Path(directory)
            static_fixture(root, state['out'])
            self.patch_object(site_release, 'upload')
            self.patch_object(deploy, 'ROOT', root)
            self.patch_object(deploy, 'source_hash', return_value=state['params']['CmsApplicationHash'])
            self.patch_object(deploy, 'backup', return_value=(root, []))
            self.patch_object(deploy, 'outputs', return_value=state['out'])
            self.patch_object(deploy, 'stack', return_value=state['stack'])
            self.patch_object(deploy, 'task')
            self.patch_object(deploy, 'site_dns')
            self.patch('urllib.request.urlopen', return_value=io.BytesIO(b'{"docs":[{"id":1}]}'))
            self.aws.side_effect = [{'Distribution': {'DistributionConfig': {'Aliases': {'Items': [deploy.DOMAIN, 'www.' + deploy.DOMAIN]}}}}, {}]
            self.run.side_effect = None
            deploy.publish()
        first_env = self.run.call_args_list[0].kwargs['env']
        self.assertEqual(first_env['PUBLIC_RECAPTCHA_SITE_KEY'], state['params']['RecaptchaSiteKey'])
        self.assertEqual(first_env['PUBLIC_GTM_ID'], state['params']['GoogleTagManagerId'])
        self.assertEqual(first_env['PUBLIC_GA4_MEASUREMENT_ID'], state['params']['GoogleAnalyticsMeasurementId'])
