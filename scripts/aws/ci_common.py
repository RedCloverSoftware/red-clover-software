"""Shared read-only discovery for GitHub releases and IAM setup."""
import hashlib
import os
import time
import re
from urllib.parse import parse_qsl, urlsplit
import deploy as d
import site_release

INFRA_FILES = ('infra/bin/infra.ts', 'infra/cdk.json', 'infra/lib/infra-stack.ts', 'infra/package-lock.json', 'infra/package.json')


def configure(stack_name, region, profile=None):
    if not re.fullmatch(r'[A-Za-z][A-Za-z0-9-]{0,127}', stack_name) or region != 'us-east-1':
        raise RuntimeError('Select the existing project stack in us-east-1.')
    d.STACK, d.REGION, d.PROFILE = stack_name, region, profile
    d.ENV.update(AWS_REGION=region, AWS_DEFAULT_REGION=region, AWS_PAGER='', AWS_EC2_METADATA_DISABLED='true')
    if profile:
        d.ENV['AWS_PROFILE'] = profile
        for key in ('AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'AWS_SESSION_TOKEN'):
            d.ENV.pop(key, None)
    else:
        # OIDC credentials stay in the environment; never create a profile file.
        d.ENV.pop('AWS_PROFILE', None)
        d.ENV.pop('AWS_DEFAULT_PROFILE', None)
    os.umask(0o077)


def infra_hash():
    digest = hashlib.sha256()
    for name in INFRA_FILES:
        digest.update(name.encode() + b'\0')
        digest.update((d.ROOT / name).read_bytes())
        digest.update(b'\0')
    return digest.hexdigest()


def service(out):
    result = d.aws('ecs', 'describe-services', '--cluster', out['CmsClusterName'], '--services', out['CmsServiceName'])
    if result.get('failures') or len(result.get('services', [])) != 1:
        raise RuntimeError('Expected exactly one existing CMS service.')
    return result['services'][0]


def inventory_output(out):
    """Older installed templates may predate the task family/revision outputs."""
    if out.get('CmsTaskFamily') and out.get('CmsTaskDefinitionArn'):
        return out
    owned = [r['PhysicalResourceId'] for r in d.owned_resources() if r['ResourceType'] == 'AWS::ECS::TaskDefinition']
    svc = service(out)
    arn = svc['taskDefinition']
    if len(owned) != 1 or owned[0] not in (arn, arn.rsplit('/', 1)[-1]):
        raise RuntimeError('Cannot identify the exact stack-owned running task definition before upgrade.')
    return {**out, 'CmsTaskDefinitionArn': arn, 'CmsTaskFamily': arn.rsplit('/', 1)[1].rsplit(':', 1)[0]}


def expected_revision(out, svc):
    if not out.get('CmsTaskDefinitionArn') or svc['taskDefinition'] != out['CmsTaskDefinitionArn']:
        raise RuntimeError('Service task definition differs from the expected CloudFormation revision.')
    return out['CmsTaskDefinitionArn']


def wait_task(out, arn, definition, seconds):
    start = time.monotonic()
    while time.monotonic() - start < seconds:
        result = d.aws('ecs', 'describe-tasks', '--cluster', out['CmsClusterName'], '--tasks', arn)
        tasks, failures = result.get('tasks', []), result.get('failures', [])
        if tasks and not failures and len(tasks) == 1 and tasks[0].get('taskArn') == arn and tasks[0].get('taskDefinitionArn') == definition:
            if tasks[0]['lastStatus'] == 'STOPPED':
                return tasks[0]
        elif not tasks and all(f.get('reason') == 'MISSING' and f.get('arn') == arn for f in failures) and time.monotonic() - start < 120:
            pass  # ECS may not expose this exact newly launched task immediately.
        else:
            raise RuntimeError(f'Cannot establish the status/revision of task {arn}. Inspect it before retrying.')
        time.sleep(10)
    raise RuntimeError(f'Maintenance task may still be running: {arn}. Inspect this exact task before recovery.')


def assert_no_tasks(out, svc=None):
    if svc is None:
        svc = service(out)
    if tuple(svc.get(key) for key in ('desiredCount', 'runningCount', 'pendingCount')) != (0, 0, 0):
        raise RuntimeError('CMS writers have not stopped.')
    # Includes standalone migrations/probes/imports, not just service tasks.
    for desired in ('RUNNING', 'STOPPED'):
        listing = d.aws('ecs', 'list-tasks', '--cluster', out['CmsClusterName'], '--family', out['CmsTaskFamily'], '--desired-status', desired)
        arns = listing.get('taskArns')
        if not isinstance(arns, list):
            raise RuntimeError('CMS task inventory was incomplete. Inspect ECS before migrating.')
        for offset in range(0, len(arns), 100):
            batch = arns[offset:offset + 100]
            result = d.aws('ecs', 'describe-tasks', '--cluster', out['CmsClusterName'], '--tasks', *batch)
            observed = result.get('tasks', [])
            # Missing observations do not establish that a possible writer stopped.
            if result.get('failures') or {task.get('taskArn') for task in observed} != set(batch):
                raise RuntimeError('CMS task inventory was incomplete. Inspect ECS before migrating; stopped writers could not be confirmed.')
            if any(task.get('lastStatus') != 'STOPPED' for task in observed):
                raise RuntimeError('Another CMS task is running/draining. Inspect it before migrating.')


class UpgradeRequired(RuntimeError):
    """The running application can be inspected but cannot use this release template."""


def healthy_stack():
    current = d.stack()
    if not current or current['StackStatus'] not in ('CREATE_COMPLETE', 'UPDATE_COMPLETE'):
        raise RuntimeError('The existing project stack must be healthy and idle. Resolve failed or interrupted deployments locally.')
    return current


def release_contract(current):
    out = d.outputs(current)
    params = {p['ParameterKey']: p['ParameterValue'] for p in current.get('Parameters', [])}
    required = {'CmsApplicationHash', 'CmsImageTag', 'CmsDesiredCount', 'CmsCpu', 'CmsAdminMfaEnabled', 'SiteAliasesEnabled'}
    if out.get('CiDeploymentContract') != '2' or not required.issubset(params):
        raise UpgradeRequired('The installed template predates the CI release parameters. Apply the reviewed workstation upgrade before rollout.')
    if out.get('ApplicationInfraHash') != infra_hash():
        raise UpgradeRequired('Infrastructure source differs from the deployed template. Review the workstation upgrade before rollout.')
    outputs = ('CmsUrl', 'CmsTaskDefinitionArn', 'CmsTaskFamily', 'CmsClusterName', 'CmsServiceName',
               'CmsEcrRepositoryName', 'SiteBucketName', 'CmsMediaBucketName', 'SiteDistributionId')
    if not all(out.get(k) for k in outputs) or not re.fullmatch(r'/cdk-bootstrap/[A-Za-z0-9_-]+/version', params.get('BootstrapVersion', '')):
        raise UpgradeRequired('The installed template lacks release resource outputs or its CDK version parameter.')
    try:
        google = d.google_parameters(current, require_recaptcha=True)
    except RuntimeError as error:
        raise UpgradeRequired(str(error)) from error
    if any(out.get(key) != value for key, value in google.items()):
        raise UpgradeRequired('Google configuration outputs do not match the retained stack parameters. Review the workstation upgrade.')
    if params['SiteAliasesEnabled'] != 'true' or params['CmsDesiredCount'] != '1':
        raise RuntimeError('Finish cutover/recovery locally. CI requires the already-live single-task service.')
    return params


def application_inventory(current, account, stack_name=None, expected_id=None):
    """Identify the manual deployment using CloudFormation ownership and the running service."""
    if not current or current.get('StackStatus') not in ('CREATE_COMPLETE', 'UPDATE_COMPLETE'):
        raise RuntimeError('The selected application must be healthy and idle before inventory.')
    out = d.outputs(current).copy()
    stack_id = current['StackId']
    prefix = f'arn:aws:cloudformation:{d.REGION}:{account}:stack/'
    if not stack_id.startswith(prefix):
        raise RuntimeError('Stack region or account differs from the selected AWS identity.')
    if (stack_name and not stack_id.startswith(f'{prefix}{stack_name}/')) or (expected_id and stack_id != expected_id):
        raise RuntimeError('Application stack ARN differs from the requested identity.')
    resources = [r for r in d.owned_resources(stack_id) if not r.get('ResourceStatus', '').startswith('DELETE_')]

    def owned(kind):
        return [r['PhysicalResourceId'] for r in resources if r['ResourceType'] == 'AWS::' + kind and r.get('PhysicalResourceId')]

    def single(kind):
        ids = owned(kind)
        if len(ids) != 1:
            raise RuntimeError(f'Expected exactly one stack-owned {kind} resource in {stack_id}.')
        return ids[0]

    def record(key, value):
        if out.get(key) and out[key] != value:
            raise RuntimeError(f'{key} differs from the stack-owned running resource. Reconcile the deployment before continuing.')
        out[key] = value

    database = single('RDS::DBInstance')
    cluster = single('ECS::Cluster')
    service_id = single('ECS::Service')
    record('CmsClusterName', cluster.rsplit('/', 1)[-1])
    record('CmsServiceName', service_id.rsplit('/', 1)[-1])
    svc = service(out)
    ecs = f'arn:aws:ecs:{d.REGION}:{account}:'
    cluster_arn = ecs + 'cluster/' + out['CmsClusterName']
    service_arns = (ecs + 'service/' + out['CmsClusterName'] + '/' + out['CmsServiceName'], ecs + 'service/' + out['CmsServiceName'])
    if (svc.get('clusterArn') != cluster_arn or cluster not in (cluster_arn, out['CmsClusterName'])
            or svc.get('serviceArn') not in service_arns or service_id not in (svc['serviceArn'], out['CmsServiceName'])):
        raise RuntimeError('ECS cluster/service identity differs from CloudFormation ownership.')
    if (svc['desiredCount'], svc['runningCount'], svc['pendingCount']) != (1, 1, 0) or len(svc.get('deployments', [])) != 1:
        raise RuntimeError('CMS must be running and stable before connecting or releasing.')
    arn = svc['taskDefinition']
    revision = single('ECS::TaskDefinition')
    task_id = arn.removeprefix(ecs + 'task-definition/')
    if (not arn.startswith(ecs + 'task-definition/') or not re.fullmatch(r'[A-Za-z0-9_-]+:[1-9][0-9]*', task_id)
            or revision not in (arn, task_id) or out.get('CmsTaskDefinitionArn', arn) != arn):
        raise RuntimeError('CMS task definition drifted from CloudFormation. Reconcile its running revision locally.')
    record('CmsTaskDefinitionArn', arn)
    definition = d.aws('ecs', 'describe-task-definition', '--task-definition', arn)['taskDefinition']
    if definition.get('taskDefinitionArn') != arn or definition.get('family') != task_id.split(':')[0] or len(definition['containerDefinitions']) != 1:
        raise RuntimeError('Unexpected CMS task revision, family or container layout.')
    record('CmsTaskFamily', definition['family'])
    record('CmsEcrRepositoryName', single('ECR::Repository'))
    registry = f'{account}.dkr.ecr.{d.REGION}.amazonaws.com'
    container = definition['containerDefinitions'][0]
    image_prefix = f"{registry}/{out['CmsEcrRepositoryName']}"
    if container['name'] != 'CmsContainer' or not re.fullmatch(re.escape(image_prefix) + r'(?::[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}(?:@sha256:[0-9a-f]{64})?|@sha256:[0-9a-f]{64})', container['image']):
        raise RuntimeError('The active CMS image does not belong to the stack-owned ECR repository.')
    env = {v['name']: v['value'] for v in container.get('environment', [])}
    runtime_url = env.get('CMS_PUBLIC_URL', '')
    if not out.get('CmsUrl'):
        out['CmsUrl'] = runtime_url
    cms_url = d.cms_url(out)
    if runtime_url and d.cms_url({'CmsUrl': runtime_url}) != cms_url:
        raise RuntimeError('Running CMS hostname differs from the application stack output.')
    if env.get('S3_BUCKET'):
        record('CmsMediaBucketName', env['S3_BUCKET'])
    buckets = owned('S3::Bucket')
    for key in ('SiteBucketName', 'CmsMediaBucketName'):
        if out.get(key) and out[key] not in buckets:
            raise RuntimeError(f'{key} does not identify a bucket owned by this stack.')
    if out.get('SiteBucketName') and out['SiteBucketName'] == out.get('CmsMediaBucketName'):
        raise RuntimeError('The website and CMS media must have distinct stack-owned buckets.')
    record('SiteDistributionId', single('CloudFront::Distribution'))
    distribution = d.aws('cloudfront', 'get-distribution', '--id', out['SiteDistributionId'])['Distribution']
    config = distribution['DistributionConfig']
    if not config['Enabled'] or not {d.DOMAIN, 'www.' + d.DOMAIN}.issubset(config.get('Aliases', {}).get('Items', [])) or not d.aliases_enabled(current):
        raise RuntimeError('Finish the site cutover. The selected distribution must serve both live site aliases.')
    return {'stack': current, 'out': out, 'service': svc, 'definition': definition, 'account': account,
            'database': database, 'registry': registry, 'resources': resources}


def verify_database(state):
    """Before a release, establish that the CMS uses the database we will snapshot."""
    db = state['database']
    arn = f"arn:aws:rds:{d.REGION}:{state['account']}:db:{db}"
    rows = d.aws('rds', 'describe-db-instances', '--db-instance-identifier', db)['DBInstances']
    if (len(rows) != 1 or rows[0].get('DBInstanceArn') != arn or rows[0].get('DBInstanceIdentifier') != db
            or rows[0].get('Engine') != 'postgres' or rows[0].get('Endpoint', {}).get('Port') != 5432):
        raise RuntimeError('The PostgreSQL instance selected for snapshots could not be verified.')
    host = rows[0]['Endpoint'].get('Address')
    container = state['definition']['containerDefinitions'][0]
    env = {row['name']: row['value'] for row in container.get('environment', [])}
    secret_names = {row['name'] for row in container.get('secrets', [])}
    if not host or env.get('DB_HOST') != host or {'DATABASE_URL', 'DB_HOST'} & secret_names or container.get('environmentFiles'):
        raise RuntimeError('The current CMS database host must be verifiable against the stack-owned RDS snapshot target.')
    if env.get('DATABASE_URL'):
        try:
            url = urlsplit(env['DATABASE_URL'])
            destination_overrides = {'host', 'hostaddr', 'port', 'service', 'servicefile'}
            query_keys = {key.lower() for key, _ in parse_qsl(url.query, keep_blank_values=True)}
            same_database = (url.scheme in ('postgres', 'postgresql') and url.hostname == host and url.port in (None, 5432)
                             and not destination_overrides.intersection(query_keys))
        except ValueError:
            same_database = False
        if not same_database:
            raise RuntimeError('The CMS connection override differs from the verified snapshot target.')


def check_release_resources(state, params):
    out = state['out']
    if params['RecaptchaApiKeySecretArn'].split(':')[3:5] != [d.REGION, state['account']]:
        raise RuntimeError('The retained reCAPTCHA API-key secret must belong to this AWS account and region.')
    expected_image = f"{state['registry']}/{out['CmsEcrRepositoryName']}:{params['CmsImageTag']}"
    if state['definition']['containerDefinitions'][0]['image'] != expected_image:
        raise RuntimeError('Running task does not match the retained release image parameter.')
    repo = d.aws('ecr', 'describe-repositories', '--repository-names', out['CmsEcrRepositoryName'])['repositories'][0]
    if repo['imageTagMutability'] != 'IMMUTABLE':
        raise UpgradeRequired('Immutable ECR tags are required before CI releases.')
    if d.aws('s3api', 'get-bucket-versioning', '--bucket', out['CmsMediaBucketName']).get('Status') != 'Enabled':
        raise UpgradeRequired('Finish the media-versioning hardening deployment before CI releases.')
    verify_database(state)
    return {**state, 'params': params}


def discover():
    current = healthy_stack()
    params = release_contract(current)
    account = d.aws('sts', 'get-caller-identity')['Account']
    return check_release_resources(application_inventory(current, account), params)


def rollout_decision(state, checkout_cms_hash):
    """Return the release lane and the deployed site marker used to select it."""
    if state['params']['CmsApplicationHash'] != checkout_cms_hash:
        return 'full', None
    marker = d.aws('s3api', 'head-object', '--bucket', state['out']['SiteBucketName'], '--key', site_release.MARKER, missing='(404)')
    recorded = (marker or {}).get('Metadata', {}).get('source')
    mode = 'unchanged' if recorded == site_release.fingerprint(state['out']) else 'site-only'
    return mode, recorded
