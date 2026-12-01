#!/usr/bin/env python3
"""Collect scoped, read-only AWS metadata. Never deploy, read secrets, or send mail."""
import argparse
import datetime as dt
import hashlib
import json
import os
from pathlib import Path
import re
import subprocess
import urllib.error
import urllib.parse
import urllib.request
import uuid
import zipfile

ROOT = Path(__file__).resolve().parents[2]
READ_OPERATIONS = {
    ('sts', 'get-caller-identity'), ('cloudformation', 'describe-stacks'),
    ('cloudformation', 'list-stack-resources'), ('rds', 'describe-db-instances'),
    ('ecs', 'describe-services'), ('ecs', 'describe-task-definition'),
    ('ecs', 'list-tasks'), ('ecs', 'describe-tasks'), ('ec2', 'describe-security-groups'),
    ('elbv2', 'describe-load-balancer-attributes'), ('elbv2', 'describe-listeners'),
    ('s3api', 'get-public-access-block'), ('s3api', 'get-bucket-encryption'),
    ('s3api', 'get-bucket-versioning'), ('s3api', 'get-bucket-lifecycle-configuration'),
    ('ecr', 'describe-repositories'), ('ecr', 'describe-image-scan-findings'),
    ('cloudfront', 'get-distribution-config'), ('cloudfront', 'get-response-headers-policy'),
    ('cloudwatch', 'get-metric-statistics'),
    ('ce', 'get-cost-and-usage'), ('elbv2', 'describe-rules'), ('cognito-idp', 'describe-user-pool'),
}
OUTPUT_KEYS = {
    'CmsUrl', 'SiteUrl', 'SiteWwwUrl', 'CmsClusterName', 'CmsServiceName',
    'CmsEcrRepositoryName', 'CmsMediaBucketName', 'SiteBucketName', 'SiteDistributionId',
    'CmsAdminUserPoolId', 'CmsAdminClientId', 'CmsAdminLoginDomain', 'CmsAdminMfaActive',
}


def pick(value, *keys):
    return {key: value[key] for key in keys if key in value}


class Collector:
    def __init__(self, args):
        self.args = args
        self.environment = os.environ.copy()
        for key in ('AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'AWS_SESSION_TOKEN'):
            self.environment.pop(key, None)
        self.environment.update(AWS_PAGER='', AWS_CLI_AUTO_PROMPT='off', AWS_IGNORE_CONFIGURED_ENDPOINT_URLS='true')
        self.report = {'format': 1, 'collectedAt': dt.datetime.now(dt.timezone.utc).isoformat(),
                       'profile': args.profile, 'stack': args.stack, 'region': args.region,
                       'metadata': {}, 'errors': [], 'notes': [
                           'Read-only snapshot; configurations may change during collection.',
                           'No secret values, environment values, application logs, object contents or database rows collected.',
                           'Resource IDs, account IDs, hostnames, network ranges and secret references are infrastructure metadata, not credentials.',
                           'Missing findings or metrics are unknown, not a security pass.',
                       ]}

    def aws(self, label, *arguments, project=lambda value: value):
        if tuple(arguments[:2]) not in READ_OPERATIONS:
            raise RuntimeError('Refusing an operation outside the read-only allowlist.')
        print(f'Reading {label}...', flush=True)
        command = ['aws', *arguments, '--profile', self.args.profile, '--region', self.args.region,
                   '--output', 'json', '--no-cli-pager', '--no-cli-auto-prompt',
                   '--cli-connect-timeout', '10', '--cli-read-timeout', '20']
        try:
            result = subprocess.run(command, env=self.environment, text=True, capture_output=True, timeout=60)
            if result.returncode:
                code = re.search(r'An error occurred \(([A-Za-z0-9_.-]+)\)', result.stderr)
                self.report['errors'].append({'probe': label, 'error': code.group(1) if code else 'AWS CLI failed; check local profile/login/permissions', 'exitCode': result.returncode})
                return {}
            data = json.loads(result.stdout) if result.stdout.strip() else {}
            self.report['metadata'][label] = project(data)
            return data
        except (OSError, subprocess.TimeoutExpired, ValueError, KeyError, TypeError) as error:
            self.report['errors'].append({'probe': label, 'error': type(error).__name__})
            return {}

    def metric(self, label, namespace, name, dimensions):
        end = dt.datetime.now(dt.timezone.utc)
        start = end - dt.timedelta(days=7)
        self.aws(label, 'cloudwatch', 'get-metric-statistics', '--namespace', namespace,
                 '--metric-name', name, '--dimensions', json.dumps([{'Name': k, 'Value': v} for k, v in dimensions.items()]),
                 '--start-time', start.isoformat(), '--end-time', end.isoformat(), '--period', '3600',
                 '--statistics', 'Average', 'Minimum', 'Maximum', 'Sum', 'SampleCount',
                 project=lambda data: {'metric': name, 'namespace': namespace, 'dimensions': dimensions,
                                       'start': start.isoformat(), 'end': end.isoformat(),
                                       'points': sorted(data.get('Datapoints', []), key=lambda row: row['Timestamp'])})

    def http(self, label, origin, path, method='HEAD'):
        parsed = urllib.parse.urlsplit(origin)
        if parsed.scheme != 'https' or parsed.username or parsed.password or parsed.netloc not in {
            'redcloversoftware.ca', 'www.redcloversoftware.ca', 'payload.redcloversoftware.ca', 'cms.redcloversoftware.ca'
        } or parsed.path not in ('', '/') or parsed.query or parsed.fragment:
            self.report['errors'].append({'probe': label, 'error': 'Unexpected public origin; HTTP probe skipped'})
            return
        class NoRedirect(urllib.request.HTTPRedirectHandler):
            def redirect_request(self, *_args):
                return None
        allowed = ('Content-Type', 'Content-Security-Policy', 'Strict-Transport-Security',
                   'X-Content-Type-Options', 'X-Frame-Options', 'Referrer-Policy',
                   'Permissions-Policy', 'Cache-Control', 'Access-Control-Allow-Origin', 'Vary')
        request = urllib.request.Request(origin.rstrip('/') + path, method=method, headers={'Accept': 'application/json'})
        try:
            try:
                response = urllib.request.build_opener(NoRedirect()).open(request, timeout=15)
            except urllib.error.HTTPError as error:
                response = error
            with response:
                self.report['metadata'][label] = {'url': request.full_url, 'method': method, 'status': response.code,
                                                  'headers': {key: response.headers[key] for key in allowed if key in response.headers}}
                # Deliberately do not read/store the body or Set-Cookie headers.
        except (OSError, ValueError) as error:
            self.report['errors'].append({'probe': label, 'error': type(error).__name__})

    def collect(self):
        self.aws('account', 'sts', 'get-caller-identity', project=lambda data: pick(data, 'Account'))
        stacks = self.aws('stack', 'cloudformation', 'describe-stacks', '--stack-name', self.args.stack,
                          project=lambda data: [pick(s, 'StackId', 'StackName', 'StackStatus', 'LastUpdatedTime') for s in data.get('Stacks', [])]).get('Stacks', [])
        if len(stacks) != 1 or not any(t.get('Key') == 'Project' and t.get('Value') == 'red-clover-astro-payload' for t in stacks[0].get('Tags', [])):
            self.report['errors'].append({'probe': 'ownership', 'error': 'Expected one stack tagged Project=red-clover-astro-payload; resource probes stopped'})
            return
        stack = stacks[0]
        outputs = {row['OutputKey']: row['OutputValue'] for row in stack.get('Outputs', []) if row['OutputKey'] in OUTPUT_KEYS}
        self.report['metadata']['outputs'] = outputs
        self.report['metadata']['siteAliasParameter'] = [p for p in stack.get('Parameters', []) if p['ParameterKey'] == 'SiteAliasesEnabled']
        self.report['metadata']['cmsParameters'] = [p for p in stack.get('Parameters', []) if p['ParameterKey'] in ('CmsCpu', 'CmsAdminMfaEnabled')]
        resources = self.aws('resources', 'cloudformation', 'list-stack-resources', '--stack-name', stack['StackId'],
                             project=lambda data: [pick(r, 'LogicalResourceId', 'ResourceType', 'ResourceStatus', 'PhysicalResourceId') for r in data.get('StackResourceSummaries', [])]).get('StackResourceSummaries', [])
        def identifiers(kind):
            return [r['PhysicalResourceId'] for r in resources if r['ResourceType'] == kind and r.get('PhysicalResourceId') and r.get('ResourceStatus') != 'DELETE_COMPLETE']

        for db_id in identifiers('AWS::RDS::DBInstance'):
            self.aws('rds-' + db_id, 'rds', 'describe-db-instances', '--db-instance-identifier', db_id,
                     project=lambda data: [pick(db, 'DBInstanceIdentifier', 'DBInstanceStatus', 'DBInstanceClass', 'Engine', 'EngineVersion',
                                                'StorageEncrypted', 'KmsKeyId', 'StorageType', 'AllocatedStorage', 'MaxAllocatedStorage',
                                                'PubliclyAccessible', 'MultiAZ', 'DeletionProtection', 'BackupRetentionPeriod',
                                                'LatestRestorableTime', 'MasterUsername', 'DBName', 'CACertificateIdentifier',
                                                'VPCSecurityGroups', 'PendingModifiedValues', 'IAMDatabaseAuthenticationEnabled') for db in data.get('DBInstances', [])])
            if self.args.metrics:
                for name in ('CPUUtilization', 'FreeableMemory', 'DatabaseConnections'):
                    self.metric('rds-metric-' + name, 'AWS/RDS', name, {'DBInstanceIdentifier': db_id})

        cluster, service = outputs.get('CmsClusterName'), outputs.get('CmsServiceName')
        image, running_digest = None, None
        if cluster and service:
            services = self.aws('ecs-service', 'ecs', 'describe-services', '--cluster', cluster, '--services', service,
                                project=lambda data: {'failures': [pick(f, 'arn', 'reason') for f in data.get('failures', [])], 'services': [pick(s, 'serviceName', 'status', 'desiredCount', 'runningCount', 'pendingCount', 'taskDefinition', 'networkConfiguration', 'deploymentConfiguration', 'capacityProviderStrategy', 'enableExecuteCommand') for s in data.get('services', [])]}).get('services', [])
            if len(services) == 1 and services[0].get('taskDefinition'):
                def task_metadata(data):
                    task = data.get('taskDefinition', {})
                    value = pick(task, 'taskDefinitionArn', 'taskRoleArn', 'executionRoleArn', 'cpu', 'memory', 'networkMode', 'runtimePlatform')
                    value['containers'] = []
                    for container in task.get('containerDefinitions', []):
                        row = pick(container, 'name', 'image', 'user', 'readonlyRootFilesystem', 'portMappings', 'linuxParameters')
                        row['environmentNames'] = [e['name'] for e in container.get('environment', [])]
                        row['secretReferences'] = [pick(e, 'name', 'valueFrom') for e in container.get('secrets', [])]
                        value['containers'].append(row)
                    return value
                definition = self.aws('ecs-task-definition', 'ecs', 'describe-task-definition', '--task-definition', services[0]['taskDefinition'], project=task_metadata).get('taskDefinition', {})
                image = next((c.get('image') for c in definition.get('containerDefinitions', []) if c.get('name') == 'CmsContainer'), None)
                arns = self.aws('running-task-sample', 'ecs', 'list-tasks', '--cluster', cluster, '--service-name', service, '--desired-status', 'RUNNING', '--max-items', '1', project=lambda data: {'taskArns': data.get('taskArns', []), 'sampleOnly': True}).get('taskArns', [])
                if arns:
                    def running_metadata(data):
                        return [dict(pick(t, 'taskArn', 'taskDefinitionArn', 'lastStatus', 'healthStatus', 'startedAt'), containers=[pick(c, 'name', 'image', 'imageDigest', 'lastStatus', 'healthStatus') for c in t.get('containers', [])]) for t in data.get('tasks', [])]
                    tasks = self.aws('running-task', 'ecs', 'describe-tasks', '--cluster', cluster, '--tasks', arns[0], project=running_metadata).get('tasks', [])
                    if tasks:
                        running_container = next((c for c in tasks[0].get('containers', []) if c.get('name') == 'CmsContainer'), {})
                        image = running_container.get('image') or image
                        running_digest = running_container.get('imageDigest')
            if self.args.metrics:
                for name in ('CPUUtilization', 'MemoryUtilization'):
                    self.metric('ecs-metric-' + name, 'AWS/ECS', name, {'ClusterName': cluster, 'ServiceName': service})

        groups = identifiers('AWS::EC2::SecurityGroup')
        if groups:
            self.aws('security-groups', 'ec2', 'describe-security-groups', '--group-ids', *groups,
                     project=lambda data: [pick(g, 'GroupId', 'GroupName', 'VpcId', 'IpPermissions', 'IpPermissionsEgress') for g in data.get('SecurityGroups', [])])
        for arn in identifiers('AWS::ElasticLoadBalancingV2::LoadBalancer'):
            self.aws('alb-attributes', 'elbv2', 'describe-load-balancer-attributes', '--load-balancer-arn', arn)
            listeners = self.aws('alb-listeners', 'elbv2', 'describe-listeners', '--load-balancer-arn', arn,
                     project=lambda data: [dict(pick(l, 'ListenerArn', 'Port', 'Protocol', 'SslPolicy', 'Certificates'), defaultActionTypes=[a.get('Type') for a in l.get('DefaultActions', [])]) for l in data.get('Listeners', [])])
            for listener in listeners.get('Listeners', []):
                if listener.get('Protocol') == 'HTTPS':
                    self.aws('alb-https-rules', 'elbv2', 'describe-rules', '--listener-arn', listener['ListenerArn'],
                             project=lambda data: [dict(pick(r, 'Priority', 'Conditions'), actionTypes=[a.get('Type') for a in r.get('Actions', [])]) for r in data.get('Rules', [])])

        if outputs.get('CmsAdminUserPoolId'):
            self.aws('admin-mfa-pool', 'cognito-idp', 'describe-user-pool', '--user-pool-id', outputs['CmsAdminUserPoolId'],
                     project=lambda data: pick(data.get('UserPool', {}), 'Id', 'MfaConfiguration', 'EnabledMfas', 'UserPoolTier', 'AdminCreateUserConfig', 'AccountRecoverySetting', 'Policies'))

        for key in ('CmsMediaBucketName', 'SiteBucketName'):
            if outputs.get(key):
                for operation in ('get-public-access-block', 'get-bucket-encryption', 'get-bucket-versioning', 'get-bucket-lifecycle-configuration'):
                    self.aws(key + '-' + operation, 's3api', operation, '--bucket', outputs[key])

        repository = outputs.get('CmsEcrRepositoryName')
        if repository:
            repos = self.aws('ecr-repository', 'ecr', 'describe-repositories', '--repository-names', repository,
                             project=lambda data: [pick(r, 'repositoryName', 'repositoryUri', 'imageTagMutability', 'imageScanningConfiguration', 'encryptionConfiguration') for r in data.get('repositories', [])]).get('repositories', [])
            if len(repos) == 1 and image and (image.startswith(repos[0]['repositoryUri'] + ':') or image.startswith(repos[0]['repositoryUri'] + '@')):
                image_id = {'imageDigest': running_digest} if running_digest else ({'imageDigest': image.split('@', 1)[1]} if '@' in image else {'imageTag': image.rsplit(':', 1)[1]})
                self.aws('ecr-image-scan', 'ecr', 'describe-image-scan-findings', '--repository-name', repository, '--image-id', json.dumps(image_id), '--max-items', '200',
                         project=lambda data: dict(pick(data, 'imageId', 'imageScanStatus', 'imageScanFindings'), truncated=bool(data.get('NextToken') or data.get('nextToken'))))
            else:
                self.report['notes'].append('No matching running/configured CMS image identified in the stack repository; image scan skipped.')

        if outputs.get('SiteDistributionId'):
            config = self.aws('cloudfront', 'cloudfront', 'get-distribution-config', '--id', outputs['SiteDistributionId'],
                              project=lambda data: dict(pick(data.get('DistributionConfig', {}), 'Aliases', 'Enabled', 'ViewerCertificate', 'PriceClass'), defaultBehavior=pick(data.get('DistributionConfig', {}).get('DefaultCacheBehavior', {}), 'ViewerProtocolPolicy', 'ResponseHeadersPolicyId', 'CachePolicyId', 'AllowedMethods'))).get('DistributionConfig', {})
            policy = config.get('DefaultCacheBehavior', {}).get('ResponseHeadersPolicyId')
            if policy:
                self.aws('site-security-headers-policy', 'cloudfront', 'get-response-headers-policy', '--id', policy,
                         project=lambda data: pick(data.get('ResponseHeadersPolicy', {}).get('ResponseHeadersPolicyConfig', {}), 'Name', 'SecurityHeadersConfig', 'CorsConfig'))
        if outputs.get('SiteUrl'):
            self.http('site-http', outputs['SiteUrl'], '/')
        if outputs.get('CmsUrl'):
            for label, path in [('health', '/api/health'), ('users-access', '/api/users?limit=1&depth=0'),
                                ('contact-settings-access', '/api/globals/contact-settings'), ('page-versions-access', '/api/pages/versions?limit=1&depth=0')]:
                self.http('cms-http-' + label, outputs['CmsUrl'], path, 'GET')
            self.http('cms-http-admin', outputs['CmsUrl'], '/admin')
        if self.args.costs:
            end = dt.datetime.now(dt.timezone.utc).date()
            start = end - dt.timedelta(days=30)
            self.report['notes'].append('Explicit --costs: account-wide service totals for 30 complete UTC days, not project-only costs; AWS reports the unit. Cost Explorer API requests can have a small charge.')
            self.aws('account-service-costs', 'ce', 'get-cost-and-usage', '--time-period', f'Start={start.isoformat()},End={end.isoformat()}',
                     '--granularity', 'DAILY', '--metrics', 'UnblendedCost', '--group-by', 'Type=DIMENSION,Key=SERVICE')

    def save(self):
        local = {}
        for relative in ('package.json', 'apps/cms/package.json', 'apps/site/package.json', 'infra/package.json', 'pnpm-lock.yaml', 'infra/package-lock.json', 'Dockerfile.cms'):
            path = ROOT / relative
            if path.is_file():
                data = path.read_bytes()
                local[relative] = {'bytes': len(data), 'sha256': hashlib.sha256(data).hexdigest()}
            else:
                local[relative] = {'missing': True}
        self.report['localFileFingerprints'] = local
        parent = ROOT / '.local' / 'security-probes'
        parent.mkdir(parents=True, exist_ok=True, mode=0o700)
        name = dt.datetime.now(dt.timezone.utc).strftime('%Y%m%dT%H%M%SZ-') + uuid.uuid4().hex[:8]
        folder = parent / name
        folder.mkdir(mode=0o700)
        (folder / 'aws-metadata.json').write_text(json.dumps(self.report, indent=2) + '\n', encoding='utf-8')
        (folder / 'README.txt').write_text('Review aws-metadata.json before attaching. It contains infrastructure metadata, selected public HTTP status/headers, and optional seven-day metrics. It excludes secret values, environment values, response bodies, application logs, source bytes and DB data. Errors and missing metrics are evidence gaps, not successful checks. No AWS settings were changed.\n', encoding='utf-8')
        archive = parent / (name + '.zip')
        with zipfile.ZipFile(archive, 'x', compression=zipfile.ZIP_DEFLATED) as output:
            for path in sorted(folder.iterdir()):
                output.write(path, path.name)
        print(f'Attach after review: {archive}\nRecorded probe errors: {len(self.report["errors"])} (permission or missing-scan errors are useful evidence).')


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--profile', default='saas-admin')
    parser.add_argument('--stack', required=True)
    parser.add_argument('--region', default='us-east-1')
    parser.add_argument('--metrics', action='store_true', help='Also read seven days of hourly CMS/RDS resource metrics for sizing decisions.')
    parser.add_argument('--costs', action='store_true', help='Opt in to account-wide 30-day service cost totals. Cost Explorer API calls can be billable.')
    args = parser.parse_args()
    if not re.fullmatch(r'[A-Za-z][A-Za-z0-9-]{0,127}', args.stack):
        parser.error('Use the explicit project stack name, not an unrelated stack or URL.')
    os.umask(0o077)
    collector = Collector(args)
    try:
        collector.collect()
    except KeyboardInterrupt:
        collector.report['notes'].append('Collection interrupted; this is partial evidence.')
    finally:
        collector.save()


if __name__ == '__main__':
    main()
