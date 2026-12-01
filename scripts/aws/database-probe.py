#!/usr/bin/env python3
"""Plan, or run, one catalog-only PostgreSQL probe in the existing ECS network.

Default: read AWS metadata and print a plan. --run creates a temporary task
definition, runs one task, reads only its marked log records, and deregisters it.
It does not redeploy CMS, expose RDS, enable ECS Exec or retrieve secret values.
"""
import argparse
import datetime as dt
import json
import os
from pathlib import Path
import re
import subprocess
import time
import uuid
import zipfile

ROOT = Path(__file__).resolve().parents[2]
PROJECT = 'red-clover-astro-payload'
READ = {('sts', 'get-caller-identity'), ('cloudformation', 'describe-stacks'),
        ('cloudformation', 'list-stack-resources'), ('ecs', 'describe-services'),
        ('ecs', 'describe-task-definition'), ('ecs', 'list-tasks'), ('ecs', 'describe-tasks'),
        ('ecr', 'describe-images'), ('rds', 'describe-db-instances'), ('logs', 'get-log-events')}
WRITE = {('ecs', 'register-task-definition'), ('ecs', 'run-task'), ('ecs', 'stop-task'), ('ecs', 'deregister-task-definition')}


class Probe:
    def __init__(self, args):
        self.args = args
        self.env = os.environ.copy()
        for key in ('AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'AWS_SESSION_TOKEN'):
            self.env.pop(key, None)
        self.env.update(AWS_PAGER='', AWS_CLI_AUTO_PROMPT='off', AWS_IGNORE_CONFIGURED_ENDPOINT_URLS='true')
        self.token = 'rc-db-' + uuid.uuid4().hex[:28]
        self.report = {'format': 1, 'collectedAt': dt.datetime.now(dt.timezone.utc).isoformat(), 'profile': args.profile,
                       'region': args.region, 'stack': args.stack, 'records': [], 'errors': []}
        self.directory = None
        self.task = self.definition = None
        self.stopped = False

    def aws(self, *args):
        operation = tuple(args[:2])
        if operation not in READ and not (self.args.run and operation in WRITE):
            raise RuntimeError('Operation outside the probe allowlist')
        result = subprocess.run(['aws', *args, '--profile', self.args.profile, '--region', self.args.region,
                                 '--output', 'json', '--no-cli-pager', '--no-cli-auto-prompt',
                                 '--cli-connect-timeout', '10', '--cli-read-timeout', '30'],
                                env=self.env, text=True, capture_output=True, timeout=90)
        if result.returncode:
            code = re.search(r'An error occurred \(([A-Za-z0-9_.-]+)\)', result.stderr)
            raise RuntimeError(' '.join(operation) + ': ' + (code.group(1) if code else 'AWS CLI failed; check profile/permissions'))
        return json.loads(result.stdout) if result.stdout.strip() else {}

    def save(self):
        if not self.directory:
            return
        temp = self.directory / 'report.tmp'
        temp.write_text(json.dumps(self.report, indent=2) + '\n', encoding='utf-8')
        os.chmod(temp, 0o600)
        temp.replace(self.directory / 'database-metadata.json')

    def prepare(self):
        account = self.aws('sts', 'get-caller-identity')['Account']
        stacks = self.aws('cloudformation', 'describe-stacks', '--stack-name', self.args.stack)['Stacks']
        if len(stacks) != 1 or not any(t.get('Key') == 'Project' and t.get('Value') == PROJECT for t in stacks[0].get('Tags', [])):
            raise RuntimeError('Expected one stack tagged Project=' + PROJECT)
        stack = stacks[0]
        if stack['StackStatus'] not in ('CREATE_COMPLETE', 'UPDATE_COMPLETE', 'UPDATE_ROLLBACK_COMPLETE'):
            raise RuntimeError('Wait for a stable stack; do not run this during deployment')
        resources = self.aws('cloudformation', 'list-stack-resources', '--stack-name', stack['StackId'])['StackResourceSummaries']
        def owned(kind):
            return {r['PhysicalResourceId'] for r in resources if r['ResourceType'] == kind and r.get('PhysicalResourceId') and r['ResourceStatus'] != 'DELETE_COMPLETE'}
        out = {o['OutputKey']: o['OutputValue'] for o in stack['Outputs']}
        self.cluster = out['CmsClusterName']
        services = self.aws('ecs', 'describe-services', '--cluster', self.cluster, '--services', out['CmsServiceName'])
        if services.get('failures') or len(services.get('services', [])) != 1:
            raise RuntimeError('CMS service lookup failed')
        service = services['services'][0]
        if service['serviceArn'] not in owned('AWS::ECS::Service') or len(service.get('deployments', [])) != 1:
            raise RuntimeError('CMS service ownership/deployment is not stable')
        original = self.aws('ecs', 'describe-task-definition', '--task-definition', service['taskDefinition'])['taskDefinition']
        if original['taskDefinitionArn'] not in owned('AWS::ECS::TaskDefinition'):
            raise RuntimeError('CMS task definition is not the stack-owned revision')
        containers = original['containerDefinitions']
        if len(containers) != 1 or containers[0]['name'] != 'CmsContainer':
            raise RuntimeError('Expected the single project CMS container')
        container = containers[0]
        environment = {e['name']: e['value'] for e in container.get('environment', [])}
        databases = owned('AWS::RDS::DBInstance')
        if len(databases) != 1:
            raise RuntimeError('Expected one owned RDS database')
        database = self.aws('rds', 'describe-db-instances', '--db-instance-identifier', next(iter(databases)))['DBInstances'][0]
        if environment.get('DB_HOST') != database['Endpoint']['Address'] or environment.get('DB_NAME') != database.get('DBName') or database['Endpoint']['Port'] != 5432:
            raise RuntimeError('Task database settings do not match the stack database')
        secrets = [s for s in container.get('secrets', []) if s['name'] in ('DB_USER', 'DB_PASS')]
        if {s['name'] for s in secrets} != {'DB_USER', 'DB_PASS'} or not all(any(s['valueFrom'].startswith(arn + ':') for arn in owned('AWS::SecretsManager::Secret')) for s in secrets):
            raise RuntimeError('Expected stack-owned DB secret references')
        role = original['executionRoleArn']
        if not re.fullmatch(r'arn:aws:iam::' + account + r':role/[A-Za-z0-9+=,.@_/-]+', role):
            raise RuntimeError('Unexpected execution role account')
        repository = out['CmsEcrRepositoryName']
        prefix = f'{account}.dkr.ecr.{self.args.region}.amazonaws.com/{repository}'
        image = container['image']
        if image.startswith(prefix + '@sha256:'):
            image_id = {'imageDigest': image.split('@', 1)[1]}
        elif image.startswith(prefix + ':'):
            image_id = {'imageTag': image[len(prefix) + 1:]}
        else:
            raise RuntimeError('Expected an image in the stack ECR repository')
        details = self.aws('ecr', 'describe-images', '--repository-name', repository, '--image-ids', json.dumps(image_id))['imageDetails']
        digest = details[0]['imageDigest']
        if not re.fullmatch(r'sha256:[0-9a-f]{64}', digest):
            raise RuntimeError('Invalid resolved image digest')
        # A changed mutable tag must not silently replace the running code for a probe.
        arns = self.aws('ecs', 'list-tasks', '--cluster', self.cluster, '--service-name', service['serviceName'], '--desired-status', 'RUNNING')['taskArns']
        if not arns:
            raise RuntimeError('No running CMS image to compare; send this message instead of starting CMS solely for the probe')
        tasks = self.aws('ecs', 'describe-tasks', '--cluster', self.cluster, '--tasks', *arns)
        if tasks.get('failures') or any(t['taskDefinitionArn'] != original['taskDefinitionArn'] or next((c.get('imageDigest') for c in t['containers'] if c['name'] == 'CmsContainer'), None) != digest for t in tasks['tasks']):
            raise RuntimeError('Running image differs from the service/ECR tag; resolve the release state first')
        log = container.get('logConfiguration', {})
        self.log_options = log.get('options', {})
        if log.get('logDriver') != 'awslogs' or not self.log_options.get('awslogs-group') or self.log_options.get('awslogs-region') != self.args.region:
            raise RuntimeError('Expected existing regional awslogs configuration')
        sql = (ROOT / 'scripts/aws/security-db-metadata.sql').read_text(encoding='utf-8')
        sql = re.sub(r'^\s*--[^\n]*', '', sql, flags=re.MULTILINE)
        statements = [part.strip() for part in sql.split(';') if part.strip()]
        if any(not re.match(r'^(BEGIN READ ONLY|SET LOCAL |SELECT |ROLLBACK$)', statement) for statement in statements):
            raise RuntimeError('Unexpected statement in the metadata SQL file')
        script = (ROOT / 'scripts/aws/database-probe.cjs').read_text(encoding='utf-8').replace('__METADATA_SQL__', json.dumps(statements))
        self.network = service['networkConfiguration']
        self.spec = {'family': self.token, 'networkMode': 'awsvpc', 'requiresCompatibilities': ['FARGATE'],
                     'executionRoleArn': role, 'cpu': '256', 'memory': '512',
                     'containerDefinitions': [{'name': 'DbMetadataProbe', 'image': prefix + '@' + digest,
                         'essential': True, 'user': 'node', 'readonlyRootFilesystem': True,
                         'workingDirectory': '/app/apps/cms', 'entryPoint': ['node'], 'command': ['--eval', script],
                         'linuxParameters': {'capabilities': {'drop': ['ALL']}},
                         'environment': [{'name': k, 'value': environment[k]} for k in ('DB_HOST', 'DB_NAME', 'DB_CA_FILE') if k in environment],
                         'secrets': secrets, 'logConfiguration': {'logDriver': 'awslogs', 'options': {
                             'awslogs-group': self.log_options['awslogs-group'], 'awslogs-region': self.args.region, 'awslogs-stream-prefix': 'DatabaseProbe'}}}],
                     'tags': [{'key': 'Project', 'value': PROJECT}, {'key': 'Purpose', 'value': 'readonly-database-probe'}]}
        if original.get('runtimePlatform'):
            self.spec['runtimePlatform'] = original['runtimePlatform']
        # Deliberately no taskRoleArn, PAYLOAD_SECRET, SES/S3 credentials, ports,
        # health check, app entrypoint or application initialization.
        self.report.update(account=account, stackId=stack['StackId'], cluster=self.cluster, imageDigest=digest,
                           database=database['DBInstanceIdentifier'], queries=statements,
                           plan={'temporaryTask': '256 CPU / 512 MiB, pinned current image', 'databaseAccess': 'catalog SELECTs and migration names/batches',
                                 'secretValuesRetrievedByWorkstation': False, 'serviceOrNetworkChanges': False})
        print(json.dumps({k: v for k, v in self.report.items() if k not in ('queries', 'records')}, indent=2))

    def execute(self):
        self.directory = ROOT / '.local/security-probes' / self.token
        self.directory.mkdir(parents=True, mode=0o700)
        self.save()
        try:
            spec_path = self.directory / 'temporary-task-definition.json'
            spec_path.write_text(json.dumps(self.spec), encoding='utf-8')
            os.chmod(spec_path, 0o600)
            self.definition = self.aws('ecs', 'register-task-definition', '--cli-input-json', 'file://' + str(spec_path))['taskDefinition']['taskDefinitionArn']
            self.report['temporaryTaskDefinition'] = self.definition
            self.save()
            result = self.aws('ecs', 'run-task', '--cluster', self.cluster, '--launch-type', 'FARGATE',
                              '--task-definition', self.definition, '--network-configuration', json.dumps(self.network),
                              '--count', '1', '--client-token', self.token, '--started-by', self.token)
            if result.get('failures') or len(result.get('tasks', [])) != 1:
                raise RuntimeError('The temporary database task could not start')
            self.task = result['tasks'][0]['taskArn']
            self.report['temporaryTask'] = self.task
            self.save()
            print('Reading metadata in temporary task ' + self.task, flush=True)
            deadline = time.monotonic() + 600
            while True:
                data = self.aws('ecs', 'describe-tasks', '--cluster', self.cluster, '--tasks', self.task)
                current = data.get('tasks', [])
                if data.get('failures') or not current:
                    if time.monotonic() >= deadline:
                        raise RuntimeError('Temporary task not visible before deadline')
                elif current[0]['lastStatus'] == 'STOPPED':
                    self.stopped = True
                    self.report['exitCode'] = next((c.get('exitCode') for c in current[0].get('containers', []) if c['name'] == 'DbMetadataProbe'), None)
                    break
                if time.monotonic() >= deadline:
                    raise RuntimeError('Temporary task exceeded ten-minute startup/execution deadline')
                time.sleep(5)
            # Log delivery is eventually consistent. Read this task's stream only.
            stream = 'DatabaseProbe/DbMetadataProbe/' + self.task.rsplit('/', 1)[1]
            for attempt in range(12):
                try:
                    events = self.aws('logs', 'get-log-events', '--log-group-name', self.log_options['awslogs-group'], '--log-stream-name', stream, '--start-from-head', '--limit', '1000')['events']
                    self.report['records'] = [json.loads(e['message'].removeprefix('RC_DB_METADATA_V1 ')) for e in events if e['message'].startswith('RC_DB_METADATA_V1 ')]
                    if any(r.get('complete') or r.get('error') for r in self.report['records']):
                        break
                except RuntimeError as error:
                    if 'ResourceNotFoundException' not in str(error):
                        raise
                time.sleep(5)
            if self.report.get('exitCode') != 0 or not any(r.get('complete') for r in self.report['records']):
                raise RuntimeError('Probe incomplete; attach the partial ZIP. Do not loosen TLS or database ingress')
        except (RuntimeError, OSError, ValueError, subprocess.TimeoutExpired, KeyboardInterrupt) as error:
            self.report['errors'].append(str(error) if isinstance(error, RuntimeError) else type(error).__name__)
        finally:
            # Only this command's newly-created task/revision can be stopped or
            # deregistered. Never touch the running service's task definition.
            for operation, identifier in (('stop-task', self.task), ('deregister-task-definition', self.definition)):
                if not identifier or (operation == 'stop-task' and self.stopped):
                    continue
                try:
                    args = ['--cluster', self.cluster, '--task', identifier, '--reason', 'Database metadata probe finished'] if operation == 'stop-task' else ['--task-definition', identifier]
                    self.aws('ecs', operation, *args)
                except (RuntimeError, OSError, subprocess.TimeoutExpired) as error:
                    self.report['errors'].append('Cleanup ' + operation + ': ' + (str(error) if isinstance(error, RuntimeError) else type(error).__name__))
            self.save()
            archive = self.directory.with_suffix('.zip')
            with zipfile.ZipFile(archive, 'x', zipfile.ZIP_DEFLATED) as zipped:
                zipped.write(self.directory / 'database-metadata.json', 'database-metadata.json')
            os.chmod(archive, 0o600)
            print('Attach: ' + str(archive), flush=True)
        return 1 if self.report['errors'] else 0


def main():
    os.umask(0o077)
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--profile', required=True)
    parser.add_argument('--stack', required=True)
    parser.add_argument('--region', default='us-east-1')
    parser.add_argument('--run', action='store_true', help='Run one billable short-lived ECS task; SQL remains read-only')
    args = parser.parse_args()
    probe = Probe(args)
    try:
        probe.prepare()
        if not args.run:
            print('Plan only. Add --run to collect with one temporary ECS task; no CMS deployment is required.')
            return 0
        return probe.execute()
    except (RuntimeError, OSError, KeyError, ValueError, subprocess.TimeoutExpired) as error:
        print(str(error) if isinstance(error, RuntimeError) else 'Probe preparation failed: ' + type(error).__name__)
        return 1


if __name__ == '__main__':
    raise SystemExit(main())
