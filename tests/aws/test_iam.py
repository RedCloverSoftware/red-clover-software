"""Review the generated IAM policy as a security contract, without creating roles."""
import contextlib
import io
import json
from pathlib import Path
import tempfile

from support import OfflineTest, fixture_state, iam


class IamPlanTests(OfflineTest):
    def generate(self, extra=()):
        state = fixture_state()
        self.patch_object(iam, 'configure')
        self.patch_object(iam, 'discover', return_value=state)
        self.aws.side_effect = None
        self.aws.return_value = {'Url': 'token.actions.githubusercontent.com', 'ClientIDList': ['sts.amazonaws.com']}
        with tempfile.TemporaryDirectory() as directory:
            destination = Path(directory) / 'template.json'
            self.patch('sys.argv', ['github-iam-plan.py', '--stack', 'TestStack', '--repository', 'business/site',
                                    '--owner-id', '123', '--repository-id', '456', '--output', str(destination), *extra])
            with contextlib.redirect_stdout(io.StringIO()):
                iam.main()
            return json.loads(destination.read_text()), state

    def test_default_trust_pins_business_ids_production_environment_and_audience(self):
        template, _ = self.generate()
        role = template['Resources']['GitHubDeployRole']['Properties']
        statement = role['AssumeRolePolicyDocument']['Statement'][0]
        self.assertEqual(statement['Action'], 'sts:AssumeRoleWithWebIdentity')
        self.assertEqual(statement['Principal'], {'Federated': 'arn:aws:iam::123456789012:oidc-provider/token.actions.githubusercontent.com'})
        self.assertEqual(statement['Condition'], {'StringEquals': {
            'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com',
            'token.actions.githubusercontent.com:sub': 'repo:business@123/site@456:environment:production',
        }})
        self.assertEqual(self.aws.call_count, 1)
        self.assertEqual(self.aws.call_args.args[:2], ('iam', 'get-open-id-connect-provider'))

    def test_legacy_repository_subject_requires_explicit_option(self):
        template, _ = self.generate(['--legacy-subject'])
        self.assertEqual(template['Outputs']['OidcSubject']['Value'], 'repo:business/site:environment:production')

    def test_release_role_cannot_mutate_infrastructure_or_pass_arbitrary_roles(self):
        template, state = self.generate()
        roles = template['Resources']
        statements = roles['GitHubDeployRole']['Properties']['Policies'][0]['PolicyDocument']['Statement']
        by_action = {}
        for statement in statements:
            actions = statement['Action'] if isinstance(statement['Action'], list) else [statement['Action']]
            for action in actions:
                by_action[action] = statement
        for forbidden in ('route53:ChangeResourceRecordSets', 'iam:CreateRole', 'iam:PutRolePolicy', 'rds:DeleteDBInstance',
                          'rds:ModifyDBInstance', 'cloudformation:CreateStack', 'cloudformation:DeleteStack', 'secretsmanager:GetSecretValue'):
            self.assertNotIn(forbidden, by_action)
        self.assertFalse(any('*' in action for action in by_action))
        cfn_role = {'Fn::GetAtt': ['CloudFormationReleaseRole', 'Arn']}
        self.assertEqual(by_action['cloudformation:UpdateStack']['Resource'], state['stack']['StackId'])
        self.assertEqual(by_action['cloudformation:UpdateStack']['Condition'], {'StringEquals': {'cloudformation:RoleARN': cfn_role}})
        self.assertEqual(by_action['ecs:RunTask']['Resource'], 'arn:aws:ecs:us-east-1:123456789012:task-definition/cms:*')
        self.assertEqual(by_action['ecs:RunTask']['Condition'], {'ArnEquals': {'ecs:cluster': state['service']['clusterArn']}, 'Bool': {'ecs:enable-execute-command': 'false'}})
        pass_roles = [s for s in statements if s['Action'] == 'iam:PassRole']
        self.assertEqual(len(pass_roles), 2)
        self.assertTrue(all(s['Resource'] != '*' and 'iam:PassedToService' in s['Condition']['StringEquals'] for s in pass_roles))
        cfn_statements = roles['CloudFormationReleaseRole']['Properties']['Policies'][0]['PolicyDocument']['Statement']
        self.assertFalse(any('DeregisterTaskDefinition' in json.dumps(statement) for statement in cfn_statements))
