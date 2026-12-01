"""Load the real orchestration code, with network/process access denied by default."""
import importlib.util
from pathlib import Path
import sys
import unittest
from unittest.mock import patch

SCRIPTS = Path(__file__).resolve().parents[2] / 'scripts' / 'aws'
sys.path.insert(0, str(SCRIPTS))
import deploy  # noqa: E402
import ci_common  # noqa: E402
import site_release  # noqa: E402


def load_script(name):
    spec = importlib.util.spec_from_file_location(name.replace('-', '_'), SCRIPTS / (name + '.py'))
    module = importlib.util.module_from_spec(spec)
    spec.loader.exec_module(module)
    return module


release = load_script('ci-release')
iam = load_script('github-iam-plan')


class OfflineTest(unittest.TestCase):
    """An unconfigured side effect fails a test instead of reaching a workstation/AWS."""

    def setUp(self):
        super().setUp()
        for target in ('subprocess.run', 'urllib.request.urlopen', 'urllib.request.OpenerDirector.open', 'socket.getaddrinfo'):
            self.patch(target, side_effect=AssertionError('Unexpected external access: ' + target))
        self.aws = self.patch('deploy.aws', side_effect=AssertionError('Unexpected AWS call'))
        self.run = self.patch('deploy.run', side_effect=AssertionError('Unexpected subprocess'))

    def patch(self, target, *args, **kwargs):
        patcher = patch(target, *args, **kwargs)
        result = patcher.start()
        self.addCleanup(patcher.stop)
        return result

    def patch_object(self, obj, name, *args, **kwargs):
        patcher = patch.object(obj, name, *args, **kwargs)
        result = patcher.start()
        self.addCleanup(patcher.stop)
        return result


def fixture_state():
    account = '123456789012'
    params = {'BootstrapVersion': '/cdk-bootstrap/hnb659fds/version', 'CmsApplicationHash': 'a' * 64, 'CmsImageTag': 'previous', 'CmsDesiredCount': '1', 'CmsCpu': '256',
              'CmsAdminMfaEnabled': 'true', 'SiteAliasesEnabled': 'true',
              'RecaptchaSiteKey': '6L' + 'fixture' * 6, 'RecaptchaProjectId': 'fixture-site',
              'RecaptchaApiKeySecretArn': f'arn:aws:secretsmanager:us-east-1:{account}:secret:fixture-recaptcha-AbCdEf',
              'RecaptchaMinScore': '0.5', 'GoogleTagManagerId': 'GTM-FIXTURE1', 'GoogleAnalyticsMeasurementId': 'G-FIXTURE1'}
    out = {'CiDeploymentContract': '2', 'ApplicationInfraHash': 'fingerprint',
           'CmsClusterName': 'test-cluster', 'CmsServiceName': 'test-service',
           'CmsTaskDefinitionArn': f'arn:aws:ecs:us-east-1:{account}:task-definition/cms:2',
           'CmsTaskFamily': 'cms', 'CmsEcrRepositoryName': 'cms-repo',
           'CmsMediaBucketName': 'test-media', 'SiteBucketName': 'test-site',
           'SiteDistributionId': 'SITE123', 'CmsUrl': 'https://payload.redcloversoftware.ca',
           **{key: params[key] for key in deploy.GOOGLE_PARAMETER_DEFAULTS}}
    current = {'StackId': f'arn:aws:cloudformation:us-east-1:{account}:stack/TestStack/uuid',
               'StackStatus': 'UPDATE_COMPLETE', 'LastUpdatedTime': 'unchanged',
               'Tags': [{'Key': 'Project', 'Value': 'red-clover-astro-payload'}],
               'Parameters': [{'ParameterKey': k, 'ParameterValue': v} for k, v in params.items()],
               'Outputs': [{'OutputKey': k, 'OutputValue': v} for k, v in out.items()]}
    service = {'desiredCount': 1, 'runningCount': 1, 'pendingCount': 0,
               'deployments': [{}], 'taskDefinition': out['CmsTaskDefinitionArn'],
               'networkConfiguration': {'awsvpcConfiguration': {'subnets': ['subnet-test']}},
               'serviceArn': f'arn:aws:ecs:us-east-1:{account}:service/test-cluster/test-service',
               'clusterArn': f'arn:aws:ecs:us-east-1:{account}:cluster/test-cluster'}
    registry = f'{account}.dkr.ecr.us-east-1.amazonaws.com'
    definition = {'family': 'cms', 'cpu': '256', 'memory': '1024', 'taskDefinitionArn': out['CmsTaskDefinitionArn'], 'containerDefinitions': [{'name': 'CmsContainer', 'image': registry + '/cms-repo:previous'}],
                  'executionRoleArn': f'arn:aws:iam::{account}:role/cms-execution',
                  'taskRoleArn': f'arn:aws:iam::{account}:role/cms-runtime'}
    database = {'DBInstanceIdentifier': 'project-db', 'DBInstanceArn': f'arn:aws:rds:us-east-1:{account}:db:project-db',
                'Engine': 'postgres', 'Endpoint': {'Address': 'project-db.fixture.invalid', 'Port': 5432}}
    definition['containerDefinitions'][0]['environment'] = [{'name': 'DB_HOST', 'value': database['Endpoint']['Address']}]
    physical = [('RDS::DBInstance', 'project-db'), ('ECS::Cluster', out['CmsClusterName']),
                ('ECS::Service', service['serviceArn']), ('ECS::TaskDefinition', out['CmsTaskDefinitionArn']),
                ('ECR::Repository', out['CmsEcrRepositoryName']), ('CloudFront::Distribution', out['SiteDistributionId']),
                ('S3::Bucket', out['SiteBucketName']), ('S3::Bucket', out['CmsMediaBucketName'])]
    return {'stack': current, 'params': params, 'out': out, 'service': service, 'definition': definition,
            'account': account, 'registry': registry, 'database': 'project-db', 'db_instance': database,
            'resources': [{'ResourceType': 'AWS::' + kind, 'PhysicalResourceId': identifier} for kind, identifier in physical]}

def static_fixture(root, out):
    dist = root / 'apps/site/dist'
    (dist / '_astro').mkdir(parents=True)
    (dist / 'contact-us').mkdir()
    (dist / '_astro/entry.abc.css').write_text('body{}')
    (dist / 'index.html').write_text('<link href="/_astro/entry.abc.css" rel="stylesheet">')
    (dist / 'sitemap-index.xml').write_text('<sitemapindex/>')
    (dist / 'contact-us/index.html').write_text(f'<form method="post" action="{out["CmsUrl"]}/api/contact" data-contact-form data-recaptcha-required="true" data-recaptcha-site-key="{out["RecaptchaSiteKey"]}"></form>')
    return dist
