#!/usr/bin/env python3
"""Local AWS CLI orchestrator. No third-party Python packages; see docs/AWS.md."""
import argparse
import datetime as dt
import getpass
import hashlib
import json
import os
from pathlib import Path
import re
import shlex
import socket
import subprocess
import sys
import tempfile
import time
import urllib.request
import uuid

if __name__ == '__main__':
    sys.modules['deploy'] = sys.modules[__name__]

from release_source import source_hash

ROOT = Path(__file__).resolve().parents[2]
DOMAIN = 'redcloversoftware.ca'
ZONE = 'Z04275671DBKK3Z387X6L'
REGION = 'us-east-1'
STACK = 'RedCloverInfraStack'
NAMES = (DOMAIN + '.', 'www.' + DOMAIN + '.')
PROFILE = 'saas-admin'
ENV = os.environ.copy()

# Non-secret CloudFormation configuration. The API key itself never travels
# through this wrapper, CDK context, outputs, process arguments or frontend builds.
GOOGLE_PARAMETER_DEFAULTS = {
    'RecaptchaSiteKey': '', 'RecaptchaProjectId': '', 'RecaptchaApiKeySecretArn': '',
    'RecaptchaMinScore': '0.5', 'GoogleTagManagerId': '', 'GoogleAnalyticsMeasurementId': '',
}


def google_parameters(current=None, overrides=None, require_recaptcha=False):
    stored = {p['ParameterKey']: p['ParameterValue'] for p in (current or {}).get('Parameters', [])}
    settings = {key: stored.get(key, default) for key, default in GOOGLE_PARAMETER_DEFAULTS.items()}
    for key, value in (overrides or {}).items():
        if key not in settings:
            raise RuntimeError('Unknown Google configuration parameter.')
        if value is not None:
            settings[key] = value
    if any(not isinstance(value, str) for value in settings.values()):
        raise RuntimeError('Google configuration values must be strings.')
    patterns = {
        'RecaptchaSiteKey': r'[A-Za-z0-9_-]{20,200}',
        'RecaptchaProjectId': r'[a-z][a-z0-9-]{4,28}[a-z0-9]',
        'RecaptchaApiKeySecretArn': r'arn:aws:secretsmanager:[a-z0-9-]+:\d{12}:secret:[A-Za-z0-9/_+=.@-]+-[A-Za-z0-9]{6}',
        'GoogleTagManagerId': r'GTM-[A-Z0-9]{4,20}',
        'GoogleAnalyticsMeasurementId': r'G-[A-Z0-9]{4,20}',
    }
    for key, pattern in patterns.items():
        if settings[key] and not re.fullmatch(pattern, settings[key]):
            raise RuntimeError(f'Invalid {key}; use the identifier, never a URL, script snippet or secret value.')
    score = settings['RecaptchaMinScore']
    if not re.fullmatch(r'(?:0\.[1-9][0-9]*|1(?:\.0+)?)', score):
        raise RuntimeError('RecaptchaMinScore must be between 0.1 and 1.')
    captcha = [bool(settings[key]) for key in ('RecaptchaSiteKey', 'RecaptchaProjectId', 'RecaptchaApiKeySecretArn')]
    if any(captcha) and not all(captcha):
        raise RuntimeError('Configure the reCAPTCHA site key, Google project ID and API-key secret ARN together.')
    if require_recaptcha and not all(captcha):
        raise RuntimeError('Production contact requires reCAPTCHA configuration. Set its site key, Google project ID and API-key secret ARN with deploy-cms before publication; never disable verification to release.')
    if bool(settings['GoogleTagManagerId']) != bool(settings['GoogleAnalyticsMeasurementId']):
        raise RuntimeError('Set both GTM and GA4 IDs, or leave both empty to disable analytics.')
    return settings


def verify_recaptcha_secret_metadata(settings, account):
    """Validate an existing same-account secret without retrieving its value."""
    arn = settings['RecaptchaApiKeySecretArn']
    if not arn:
        return
    if arn.split(':')[3:5] != [REGION, account]:
        raise RuntimeError('The reCAPTCHA API-key secret must be in the selected AWS account and region.')
    secret = aws('secretsmanager', 'describe-secret', '--secret-id', arn)
    if secret.get('ARN') != arn or secret.get('DeletedDate'):
        raise RuntimeError('The reCAPTCHA API-key secret is missing, pending deletion or changed identity.')
    if secret.get('KmsKeyId') not in (None, 'alias/aws/secretsmanager'):
        raise RuntimeError('Use the default AWS-managed Secrets Manager encryption key; a customer-managed key requires a separately reviewed ECS execution-role grant.')
    if not any('AWSCURRENT' in stages for stages in secret.get('VersionIdsToStages', {}).values()):
        raise RuntimeError('The reCAPTCHA API-key secret has no current value. Populate it privately before deployment.')


def public_google_environment(out):
    """Only selected-stack public IDs may enter an Astro publication."""
    settings = google_parameters(overrides={key: out.get(key, default) for key, default in GOOGLE_PARAMETER_DEFAULTS.items()}, require_recaptcha=True)
    return {
        'PUBLIC_RECAPTCHA_SITE_KEY': settings['RecaptchaSiteKey'],
        'PUBLIC_GTM_ID': settings['GoogleTagManagerId'],
        'PUBLIC_GA4_MEASUREMENT_ID': settings['GoogleAnalyticsMeasurementId'],
    }


def build_process_environment():
    # Keep tool lookup, locale and package manager state. Credentials, OIDC request
    # endpoints and unrelated PUBLIC_* overrides never enter the Astro process.
    keys = ('PATH', 'HOME', 'LANG', 'LC_ALL', 'TMPDIR', 'CI', 'COREPACK_HOME', 'PNPM_HOME', 'XDG_CACHE_HOME')
    return {**{key: ENV[key] for key in keys if key in ENV}, 'ASTRO_TELEMETRY_DISABLED': '1'}


def site_build_environment(out):
    base = cms_url(out)
    return dict(build_process_environment(), CMS_URL=base, PUBLIC_CMS_URL=base, CMS_REQUIRED='true',
                PUBLIC_SITE_URL=f'https://{DOMAIN}', **public_google_environment(out))


def run(command, cwd=None, capture=False, env=None):
    return subprocess.run(command, cwd=cwd or ROOT, env=env or ENV, text=True, check=True, stdout=subprocess.PIPE if capture else None)


def aws(*args, missing=None):
    command = ['aws', *args, *(['--profile', PROFILE] if PROFILE else []), '--region', REGION, '--output', 'json', '--no-cli-pager']
    result = subprocess.run(command, cwd=ROOT, env=ENV, text=True, capture_output=True)
    if result.returncode:
        if missing and missing in result.stderr:
            return None
        raise RuntimeError(result.stderr.strip() or 'AWS command failed')
    return json.loads(result.stdout) if result.stdout.strip() else {}


def save(directory, name, value):
    target = directory / name
    with target.open('x', encoding='utf-8') as handle:
        json.dump(value, handle, indent=2)
        handle.write('\n')
    return target


def records():
    # AWS CLI auto-pagination is intentional: snapshot the entire zone.
    return aws('route53', 'list-resource-record-sets', '--hosted-zone-id', ZONE)['ResourceRecordSets']


def backup(label):
    account = aws('sts', 'get-caller-identity')
    zone = aws('route53', 'get-hosted-zone', '--id', ZONE)
    if zone['HostedZone']['Name'].lower() != DOMAIN + '.' or zone['HostedZone']['Config']['PrivateZone']:
        raise RuntimeError('Expected the existing public redcloversoftware.ca zone; refusing changes.')
    directory = (ROOT / '.local' / 'aws-backups').resolve() / (dt.datetime.now(dt.timezone.utc).strftime('%Y%m%dT%H%M%S.%fZ-') + label)
    directory.mkdir(parents=True, mode=0o700)
    save(directory, 'identity.json', account)
    save(directory, 'zone.json', zone)
    rows = records()
    save(directory, 'records.json', {'ResourceRecordSets': rows})
    save(directory, 'manifest.json', {'profile': PROFILE, 'region': REGION, 'account': account['Account'], 'zone': ZONE, 'purpose': label})
    print(f"AWS account {account['Account']}; profile {PROFILE}; region {REGION}\nFull DNS backup: {directory}", flush=True)
    return directory, rows


def stack():
    data = aws('cloudformation', 'describe-stacks', '--stack-name', STACK, missing='does not exist')
    return data['Stacks'][0] if data else None


def outputs(current=None):
    if current is None:
        current = stack()
    if not current:
        raise RuntimeError('Deploy the infrastructure/CMS first.')
    if not any(t['Key'] == 'Project' and t['Value'] == 'red-clover-astro-payload' for t in current.get('Tags', [])):
        raise RuntimeError('The selected stack is not tagged for this project. Refusing to use its resources; select the existing project stack explicitly.')
    return {item['OutputKey']: item['OutputValue'] for item in (current.get('Outputs') or [])}


def owned_resources(stack_id=None):
    return aws('cloudformation', 'list-stack-resources', '--stack-name', stack_id or STACK)['StackResourceSummaries']


def validate_cms_subdomain(value):
    if not isinstance(value, str) or not re.fullmatch(r'[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?', value) or value == 'www':
        raise RuntimeError('CMS subdomain must be one lowercase DNS label other than www, for example payload.')
    return value


def cms_url(out):
    value = out.get('CmsUrl') or ''
    match = re.fullmatch(r'https://([a-z0-9-]+)\.' + re.escape(DOMAIN) + r'/?', value)
    if not match:
        raise RuntimeError('The selected stack has no valid CmsUrl output. Do not adopt an unrelated stack; use the new project stack.')
    validate_cms_subdomain(match.group(1))
    return value.rstrip('/')


def cms_subdomain(current, requested=None):
    if requested is not None:
        validate_cms_subdomain(requested)
    if current:
        out = {item['OutputKey']: item['OutputValue'] for item in (current.get('Outputs') or [])}
        if not out.get('CmsUrl'):
            from ci_common import application_inventory
            account = aws('sts', 'get-caller-identity')['Account']
            out = application_inventory(current, account, STACK, current['StackId'])['out']
        stored = cms_url(out).removeprefix('https://').split('.')[0]
        if requested is not None and requested != stored:
            raise RuntimeError(f'This stack already uses {stored}.{DOMAIN}. Changing an existing CMS hostname needs a separate migration; no resources were changed.')
        return stored
    return requested or 'cms'


def changes_apply(directory, changes, filename):
    if not changes:
        print('DNS already matches; no changes submitted.')
        return
    batch = save(directory, filename, {'Comment': 'Red Clover scoped deployment', 'Changes': changes})
    result = aws('route53', 'change-resource-record-sets', '--hosted-zone-id', ZONE, '--change-batch', 'file://' + str(batch))
    save(directory, filename + '.receipt.json', result)
    print('Waiting for Route 53 INSYNC...', flush=True)
    aws('route53', 'wait', 'resource-record-sets-changed', '--id', result['ChangeInfo']['Id'])


def same_record(a, b):
    # Normalize DNS names only; other settings (including TTL) remain exact.
    def normalized(row):
        row = json.loads(json.dumps(row))
        row['Name'] = row['Name'].rstrip('.').lower()
        if 'AliasTarget' in row:
            row['AliasTarget']['DNSName'] = row['AliasTarget']['DNSName'].rstrip('.').lower()
        return row
    return normalized(a) == normalized(b)


def address_records(rows):
    return sorted((r for r in rows if r['Name'].lower() in NAMES and r['Type'] in ('A', 'AAAA', 'CNAME')), key=lambda r: (r['Name'], r['Type'], r.get('SetIdentifier', '')))


def cms_address_records(rows):
    return [r for r in rows if r['Name'].rstrip('.').lower() == f'cms.{DOMAIN}' and r['Type'] in ('A', 'AAAA', 'CNAME')]


def cms_alias_target(record):
    # Keep recovery narrower than general DNS management: one plain A alias.
    if set(record) != {'Name', 'Type', 'AliasTarget'} or record['Name'].rstrip('.').lower() != f'cms.{DOMAIN}' or record['Type'] != 'A':
        raise RuntimeError('CMS recovery accepts only one plain cms A alias, without routing policies or health checks.')
    alias = record['AliasTarget']
    if not isinstance(alias, dict) or set(alias) != {'HostedZoneId', 'DNSName', 'EvaluateTargetHealth'} or not isinstance(alias['EvaluateTargetHealth'], bool) or not isinstance(alias['DNSName'], str) or not isinstance(alias['HostedZoneId'], str):
        raise RuntimeError('Unexpected CMS alias settings; inspect them manually.')
    name = alias['DNSName'].rstrip('.').lower().removeprefix('dualstack.')
    if not re.fullmatch(r'[a-z0-9-]+\.' + re.escape(REGION) + r'\.elb\.amazonaws\.com', name):
        raise RuntimeError(f'CMS alias is not a load balancer endpoint in {REGION}; automatic recovery is not applicable.')
    return name


def stale_cms_target_evidence(record):
    target = cms_alias_target(record)
    def normalized(name):
        return name.rstrip('.').lower().removeprefix('dualstack.')
    # Both APIs paginate automatically. Access failures abort, never imply absence.
    modern = aws('elbv2', 'describe-load-balancers')['LoadBalancers']
    classic = aws('elb', 'describe-load-balancers')['LoadBalancerDescriptions']
    if any(normalized(lb['DNSName']) == target for lb in modern + classic):
        raise RuntimeError('The CMS target exists in this account. Resolve its ownership/import explicitly; no DNS was changed.')
    lookups = []
    # An active cross-account ELB may be absent from these inventories. Also
    # require both AWS endpoint forms to be unresolvable, not merely unhealthy.
    for name in (target, 'dualstack.' + target):
        try:
            socket.getaddrinfo(name, 443, type=socket.SOCK_STREAM)
        except socket.gaierror as error:
            if error.errno != socket.EAI_NONAME:
                raise RuntimeError(f'DNS lookup for {name} failed inconclusively ({error}); retry after resolving the DNS issue.') from error
            lookups.append({'name': name, 'result': 'EAI_NONAME'})
        else:
            raise RuntimeError(f'The CMS target {name} still resolves. It could be cross-account or recently changed; no DNS was changed. Resolve ownership manually.')
    return {'target': target, 'matchingElbv2': [], 'matchingClassicElb': [], 'systemResolver': lookups, 'checkedAt': dt.datetime.now(dt.timezone.utc).isoformat()}


def release_stale_cms_dns(plan_path=None, apply=False):
    if apply and not plan_path:
        raise RuntimeError('Create/review a release-stale-cms-dns plan first, then pass its exact --plan path with --apply.')
    plan = json.loads(Path(plan_path).read_text(encoding='utf-8')) if plan_path else None
    if plan_path and not isinstance(plan, dict):
        raise RuntimeError('The saved CMS DNS plan must be a JSON object.')
    directory, rows = backup('cms-dns-release-apply' if apply else 'cms-dns-release-plan')
    account = json.loads((directory / 'identity.json').read_text(encoding='utf-8'))['Account']
    scope = {'account': account, 'profile': PROFILE, 'region': REGION, 'zone': ZONE, 'stack': STACK}
    if plan is not None:
        if plan.get('format') != 'red-clover-stale-cms-dns-v1' or plan.get('scope') != scope or not isinstance(plan.get('record'), dict):
            raise RuntimeError('The saved CMS DNS plan does not match this account/profile/region/zone/stack.')
        cms_alias_target(plan['record'])
        save(directory, 'plan-used.json', plan)
    selected = cms_address_records(rows)
    if not selected:
        print('No CMS address record exists; nothing to release. Retry deploy-cms with the same stack and flags.')
        return
    if len(selected) != 1:
        raise RuntimeError('Multiple CMS address records exist; inspect them manually. No DNS was changed.')
    record = selected[0]
    cms_alias_target(record)
    if plan is not None and record != plan['record']:
        raise RuntimeError('CMS DNS changed since the saved plan. No DNS was changed; review the current record.')
    current = stack()
    if current and any(r['LogicalResourceId'].startswith('CmsDnsRecord') for r in owned_resources()):
        raise RuntimeError('The selected stack already owns CMS DNS. Repair it through CloudFormation instead of releasing its record.')
    evidence = stale_cms_target_evidence(record)
    save(directory, 'target-evidence.json', evidence)
    rollback = save(directory, 'cms-dns-restore.json', {'Comment': 'Restore only the released CMS record if still absent', 'Changes': [{'Action': 'CREATE', 'ResourceRecordSet': record}]})
    print('Proposed deletion of this one stale CMS address record:\n' + json.dumps(record, indent=2), flush=True)
    if not apply:
        path = save(directory, 'cms-dns-plan.json', {'format': 'red-clover-stale-cms-dns-v1', 'scope': scope, 'record': record, 'evidence': evidence})
        print('Target absent from ELBv2/Classic ELB inventories and unresolvable through the system resolver. Confirm this is your obsolete CMS endpoint; these checks do not establish historical ownership.')
        print('Plan only. After reviewing, apply with:\n' + shlex.join(['python3', 'scripts/aws/deploy.py', '--profile', PROFILE, '--stack', STACK, 'release-stale-cms-dns', '--plan', str(path), '--apply']))
        return
    # Recheck after remote lookups. Route 53 also enforces exact record values
    # for DELETE; a changed target is never overwritten with an UPSERT.
    if cms_address_records(records()) != [record]:
        raise RuntimeError('CMS DNS changed during the checks. No DNS was changed; review the current record.')
    changes_apply(directory, [{'Action': 'DELETE', 'ResourceRecordSet': record}], 'cms-dns-deleted.json')
    print(f'Released only cms.{DOMAIN} A. Retry deploy-cms with the same stack and flags; CDK will create its replacement. Restore batch if needed while the name remains absent: {rollback}')


def site_dns_changes(rows, target):
    selected = [r for r in rows if r['Name'].lower() in NAMES and r['Type'] in ('A', 'AAAA')]
    if any(r['Name'].lower() in NAMES and r['Type'] == 'CNAME' for r in rows):
        raise RuntimeError('An apex/www CNAME exists. No record was changed; resolve that conflict explicitly before using address-record cutover.')
    plain = {'Name', 'Type', 'TTL', 'ResourceRecords', 'AliasTarget'}
    if any(set(r) - plain for r in selected):
        raise RuntimeError('Apex/www has health checks or a routing policy. Refusing to flatten it automatically.')
    changes, rollback = [], []
    for name in NAMES:
        for kind in ('A', 'AAAA'):
            old = next((r for r in selected if r['Name'].lower() == name and r['Type'] == kind), None)
            new = {'Name': name, 'Type': kind, 'AliasTarget': {'HostedZoneId': 'Z2FDTNDATAQYW2', 'DNSName': target, 'EvaluateTargetHealth': False}}
            if old and same_record(old, new):
                continue
            # Exact DELETE + CREATE is transactional and rejects stale values;
            # CREATE also refuses to overwrite a record created concurrently.
            if old:
                changes.append({'Action': 'DELETE', 'ResourceRecordSet': old})
            changes.append({'Action': 'CREATE', 'ResourceRecordSet': new})
            rollback.append({'Action': 'DELETE', 'ResourceRecordSet': new})
            if old:
                rollback.append({'Action': 'CREATE', 'ResourceRecordSet': old})
    return changes, rollback


def site_dns(apply=False, expected_records=None):
    directory, rows = backup('site-dns')
    if expected_records is not None and address_records(rows) != expected_records:
        raise RuntimeError('Site DNS changed since the alias transfer plan. No DNS changes submitted; inspect the current records before continuing.')
    out = outputs()
    dist = aws('cloudfront', 'get-distribution', '--id', out['SiteDistributionId'])['Distribution']
    aliases = dist['DistributionConfig'].get('Aliases', {}).get('Items', [])
    if not all(name.rstrip('.') in aliases for name in NAMES) or not dist['DistributionConfig']['Enabled'] or not dist['DistributionConfig']['IsIPV6Enabled'] or dist['Status'] != 'Deployed':
        raise RuntimeError('CloudFront must be deployed, enabled, IPv6-enabled and own both site aliases.')
    target = dist['DomainName'] + '.'
    changes, rollback = site_dns_changes(rows, target)
    save(directory, 'site-plan.json', {'Comment': 'Apex/www A and AAAA only', 'Changes': changes})
    save(directory, 'site-rollback.json', {'Comment': 'Restore only records changed by this cutover', 'Changes': rollback})
    print(f'Planned {len(changes)} operations affecting apex/www A/AAAA only. Target: {target}')
    if apply:
        changes_apply(directory, changes, 'site-applied.json')
    else:
        print('Plan only. Use site-dns --apply or publish to perform the cutover.')


def email_status():
    identity = aws('sesv2', 'get-email-identity', '--email-identity', DOMAIN, missing='NotFoundException')
    account = aws('sesv2', 'get-account')
    print(json.dumps({'region': REGION, 'identityVerified': (identity or {}).get('VerifiedForSendingStatus', False), 'dkim': (identity or {}).get('DkimAttributes', {}), 'sendingEnabled': account.get('SendingEnabled'), 'productionAccess': account.get('ProductionAccessEnabled')}, indent=2))
    print('Sandbox accounts can use the form if the administrator recipient is verified. Run check-contact after saving the production Payload settings.')


def setup_email():
    directory, rows = backup('ses-dkim')
    identity = aws('sesv2', 'get-email-identity', '--email-identity', DOMAIN, missing='NotFoundException')
    if identity is None:
        aws('sesv2', 'create-email-identity', '--email-identity', DOMAIN)
        identity = aws('sesv2', 'get-email-identity', '--email-identity', DOMAIN)
    save(directory, 'ses-identity-before.json', identity)
    dkim = identity.get('DkimAttributes', {})
    tokens = dkim.get('Tokens', [])
    if dkim.get('SigningAttributesOrigin') not in (None, 'AWS_SES') or not tokens:
        raise RuntimeError('Existing identity is not a standard Easy DKIM identity. Its signing configuration was preserved; review it manually.')
    changes = []
    for token in tokens:
        if not re.fullmatch(r'[A-Za-z0-9]+', token):
            raise RuntimeError('Unexpected DKIM token.')
        name, value = f'{token}._domainkey.{DOMAIN}.', f'{token}.dkim.amazonses.com.'
        existing = [r for r in rows if r['Name'].lower() == name.lower()]
        if existing:
            if len(existing) != 1 or existing[0]['Type'] != 'CNAME' or set(existing[0]) - {'Name', 'Type', 'TTL', 'ResourceRecords'} or [r['Value'].rstrip('.').lower() for r in existing[0].get('ResourceRecords', [])] != [value.rstrip('.').lower()]:
                raise RuntimeError(f'DKIM conflict at {name}; refusing to replace existing DNS.')
            continue
        changes.append({'Action': 'CREATE', 'ResourceRecordSet': {'Name': name, 'Type': 'CNAME', 'TTL': 300, 'ResourceRecords': [{'Value': value}]}})
    changes_apply(directory, changes, 'dkim-created.json')
    if not dkim.get('SigningEnabled'):
        aws('sesv2', 'put-email-identity-dkim-attributes', '--email-identity', DOMAIN, '--signing-enabled')
    email_status()
    print('SES verification is asynchronous. Rerun email-status later; MX/SPF/DMARC and existing mail service records were not changed.')


def task(script, apply=False, require_stopped=False, extra_env=None, out=None):
    from ci_common import inventory_output
    out = inventory_output(outputs() if out is None else out)
    service = aws('ecs', 'describe-services', '--cluster', out['CmsClusterName'], '--services', out['CmsServiceName'])
    if service.get('failures') or len(service.get('services', [])) != 1:
        raise RuntimeError('CMS service lookup failed.')
    service = service['services'][0]
    from ci_common import assert_no_tasks, expected_revision
    if require_stopped:
        assert_no_tasks(out, service)
    definition = expected_revision(out, service)
    # Maintenance runs in a separate stopped/one-off task; DDL and content
    # imports may legitimately exceed the public CMS statement time budget.
    override = {'name': 'CmsContainer', 'command': ['pnpm', '--filter', '@red-clover/cms', script], 'environment': [{'name': 'CMS_DB_STATEMENT_TIMEOUT_MS', 'value': '0'}]}
    if script in ('bootstrap:contact-preflight', 'bootstrap:staged-preflight'):
        mode = 'staged' if script == 'bootstrap:staged-preflight' else 'live'
        override['command'] = ['node', '-e', (ROOT / 'scripts/aws/contact-preflight.cjs').read_text(), mode]
    if apply:
        override['environment'].append({'name': 'CMS_STAGING_APPLY', 'value': '1'})
    if extra_env:
        override.setdefault('environment', []).extend({'name': name, 'value': value} for name, value in extra_env.items())
    result = aws('ecs', 'run-task', '--cluster', out['CmsClusterName'], '--launch-type', 'FARGATE', '--task-definition', definition, '--network-configuration', json.dumps(service['networkConfiguration']), '--overrides', json.dumps({'containerOverrides': [override]}))
    if result.get('failures') or len(result.get('tasks', [])) != 1:
        raise RuntimeError('CMS task failed to start: ' + json.dumps(result.get('failures', [])))
    arn = result['tasks'][0]['taskArn']
    print(f'Running {script}: {arn}', flush=True)
    from ci_common import wait_task
    current = wait_task(out, arn, definition, 3600)
    definition = aws('ecs', 'describe-task-definition', '--task-definition', definition)['taskDefinition']
    log = next(c for c in definition['containerDefinitions'] if c['name'] == 'CmsContainer').get('logConfiguration', {}).get('options', {})
    if log.get('awslogs-group') and log.get('awslogs-stream-prefix'):
        stream = f"{log['awslogs-stream-prefix']}/CmsContainer/{arn.rsplit('/', 1)[1]}"
        events = aws('logs', 'get-log-events', '--log-group-name', log['awslogs-group'], '--log-stream-name', stream, '--limit', '100', missing='ResourceNotFoundException')
        for event in (events or {}).get('events', []):
            print(event['message'])
    containers = [c for c in current.get('containers', []) if c['name'] == 'CmsContainer']
    if not containers or containers[0].get('exitCode') != 0:
        raise RuntimeError(f"CMS task failed: {arn}; {current.get('stoppedReason', '')}")


def aliases_enabled(current):
    return next((p['ParameterValue'] for p in (current or {}).get('Parameters', []) if p['ParameterKey'] == 'SiteAliasesEnabled'), 'true') == 'true'


def site_alias_inventory():
    names = {n.rstrip('.') for n in NAMES}
    return [{key: d.get(key) for key in ('Id', 'ARN', 'DomainName', 'Status', 'Enabled', 'Comment', 'Aliases')}
            for d in aws('cloudfront', 'list-distributions').get('DistributionList', {}).get('Items', [])
            if names.intersection(d.get('Aliases', {}).get('Items', []))]


def cdk(mode, tag, enabled=True, count=0, attach_aliases=None, cms_label=None, google=None, cms_hash=None, change_set=None, runtime=None):
    if mode not in ('diff', 'deploy'):
        raise RuntimeError('Unsupported CDK operation.')
    current = stack()
    cms_label = cms_subdomain(current, cms_label)
    if attach_aliases is None:
        attach_aliases = aliases_enabled(current)
    if current and not attach_aliases:
        out = {o['OutputKey']: o['OutputValue'] for o in current.get('Outputs', [])}
        if out.get('SiteDistributionId'):
            target = aws('cloudfront', 'get-distribution', '--id', out['SiteDistributionId'])['Distribution']
            if set(target['DistributionConfig'].get('Aliases', {}).get('Items', [])) & {n.rstrip('.') for n in NAMES}:
                raise RuntimeError('A site alias transfer is incomplete. Resume cutover-site with its saved plan before running another CDK deployment; refusing to remove transferred aliases.')
    # The pinned CLI accepts --parameters on deploy, not diff. Template diff
    # also avoids creating a change set with the wrong parameter defaults.
    stored = {p['ParameterKey']: p['ParameterValue'] for p in (current or {}).get('Parameters', [])}
    previous_hash = stored.get('CmsApplicationHash', 'unrecorded') if stored.get('CmsImageTag') == tag else 'unrecorded'
    runtime = runtime or {}
    settings = {'SiteAliasesEnabled': str(attach_aliases).lower(),
                'CmsImageTag': tag,
                'CmsApplicationHash': cms_hash or previous_hash,
                'CmsDesiredCount': str(count),
                'CmsCpu': stored.get('CmsCpu', runtime.get('CmsCpu', '256')),
                'CmsAdminMfaEnabled': stored.get('CmsAdminMfaEnabled', runtime.get('CmsAdminMfaEnabled', 'false')),
                **google_parameters(current, google, require_recaptcha=enabled and count == 1)}
    if settings['CmsCpu'] not in ('256', '512') or settings['CmsAdminMfaEnabled'] not in ('true', 'false'):
        raise RuntimeError('Unsupported stored CMS sizing/MFA parameter; inspect the selected stack before deploying.')
    options = [part for key, value in settings.items() for part in ('--parameters', f'{STACK}:{key}={value}')] if mode == 'deploy' else ['--method=template']
    if change_set:
        if mode != 'deploy':
            raise ValueError('Preparing a change set requires CDK deploy.')
        options += ['--method=prepare-change-set', '--change-set-name', change_set]
    if mode == 'diff':
        print(f'Template-only diff; conditions are not evaluated. Deployment will explicitly use SiteAliasesEnabled={str(attach_aliases).lower()} and CMS https://{cms_label}.{DOMAIN}.', flush=True)
    run(['npx', '--no-install', 'cdk', mode, STACK, '--profile', PROFILE, *options, '-c', 'manageSiteDns=false', '-c', f'cmsSubdomain={cms_label}', '-c', f"deployCms={str(enabled).lower()}", '-c', f'cmsImageTag={tag}', '-c', f'cmsDesiredCount={count}'], cwd=ROOT / 'infra')


# Narrow historical exception grounded in the owner's 2026-11-11 stack status
# and event attachments. The old build tagged resources but omitted the stack
# tag under explicitStackTags. This is NOT permission to adopt untagged stacks.
REVIEWED_UNTAGGED_FAILED_CREATE = {
    'stackId': 'arn:aws:cloudformation:us-east-1:807434077491:stack/RedCloverWebsiteStack/6778bea0-de12-11f1-9f64-12ffd9c5e733',
    'retainedResources': {
        'RedCloverBackupVault18195CF6': 'RedCloverWebsiteStackRedCloverBackupVault506F2B12',
        'CmsMediaBucketA416D380': 'redcloverwebsitestack-cmsmediabucketa416d380-xlcx9cq7xumh',
        'SiteBucket397A1860': 'redcloverwebsitestack-sitebucket397a1860-um0u6rwe1pds',
        'CmsRepo02AAD653': 'redcloverwebsitestack-cmsrepo02aad653-y64ptadypy2c',
    },
}


def recover_failed_create(expected_stack_id, apply=False):
    # This operation is only for a rolled-back first creation, never an update
    # rollback or the old site's stack. All live resources must already be gone
    # except explicitly retained storage; no storage API deletion is performed.
    if STACK == 'RedCloverInfraStack':
        raise RuntimeError('This recovery command never deletes the old RedCloverInfraStack.')
    current = stack()
    if not current:
        print('The selected stack is absent. No deletion submitted; retry deploy-cms with the original stack and hostname flags.')
        return
    if current['StackId'] != expected_stack_id or current['StackStatus'] != 'ROLLBACK_COMPLETE':
        raise RuntimeError('Recovery requires the exact reviewed stack ARN in ROLLBACK_COMPLETE. No deletion submitted.')
    project_tag = next((t['Value'] for t in (current.get('Tags') or []) if t['Key'] == 'Project'), None)
    if project_tag is not None and project_tag != 'red-clover-astro-payload':
        raise RuntimeError('The failed stack has a conflicting Project tag. No deletion submitted.')
    reviewed_untagged = project_tag is None and expected_stack_id == REVIEWED_UNTAGGED_FAILED_CREATE['stackId']
    if project_tag is None and not reviewed_untagged:
        raise RuntimeError('The failed stack is untagged and is not the exact failed instance reviewed from the supplied logs. No deletion submitted.')
    directory, _ = backup('failed-create-apply' if apply else 'failed-create-plan')
    resources = owned_resources()
    template = aws('cloudformation', 'get-template', '--stack-name', expected_stack_id)
    events = aws('cloudformation', 'describe-stack-events', '--stack-name', expected_stack_id)['StackEvents']
    save(directory, 'stack.json', current)
    save(directory, 'template.json', template)
    save(directory, 'resources.json', resources)
    fields = ('Timestamp', 'LogicalResourceId', 'ResourceType', 'ResourceStatus', 'ResourceStatusReason', 'PhysicalResourceId')
    save(directory, 'events.json', [{key: e.get(key) for key in fields} for e in events])
    body = template['TemplateBody']
    if isinstance(body, str):
        try:
            body = json.loads(body)
        except ValueError as error:
            raise RuntimeError('Expected the project JSON template; inspect this stack manually.') from error
    retained = []
    storage_types = {'AWS::S3::Bucket', 'AWS::ECR::Repository', 'AWS::Backup::BackupVault'}
    for resource in resources:
        status = resource['ResourceStatus']
        if status == 'DELETE_COMPLETE' or (status == 'CREATE_FAILED' and not resource.get('PhysicalResourceId')):
            continue
        policy = body.get('Resources', {}).get(resource['LogicalResourceId'], {}).get('DeletionPolicy')
        if status != 'DELETE_SKIPPED' or resource['ResourceType'] not in storage_types or policy != 'Retain':
            raise RuntimeError(f"Recovery requires manual review: {resource['LogicalResourceId']} ({resource['ResourceType']}) is {status} with deletion policy {policy}. Backups: {directory}. No deletion submitted.")
        retained.append({key: resource.get(key) for key in ('LogicalResourceId', 'ResourceType', 'PhysicalResourceId')})
    if reviewed_untagged:
        observed = {r['LogicalResourceId']: r['PhysicalResourceId'] for r in retained}
        if observed != REVIEWED_UNTAGGED_FAILED_CREATE['retainedResources']:
            raise RuntimeError(f'The untagged failed stack retained-resource inventory differs from the reviewed logs. Backups: {directory}. No deletion submitted.')
    ownership = 'Exact failed ARN and retained-resource inventory reviewed from supplied logs (historical missing stack tag)' if reviewed_untagged else 'Project stack tag'
    plan = {'action': 'Delete only the rolled-back stack; retain the listed storage', 'stackId': expected_stack_id, 'ownershipEvidence': ownership, 'retainedResources': retained}
    save(directory, 'failed-create-plan.json', plan)
    print(json.dumps(plan, indent=2), flush=True)
    if not apply:
        print('Plan only. After reviewing, apply with:\n' + shlex.join(['python3', 'scripts/aws/deploy.py', '--profile', PROFILE, '--stack', STACK, 'recover-failed-create', '--stack-id', expected_stack_id, '--apply']))
        return
    # Recheck the exact instance after collecting the backup. ROLLBACK_COMPLETE
    # cannot be updated; using its ARN also protects a recreated same-name stack.
    latest = aws('cloudformation', 'describe-stacks', '--stack-name', expected_stack_id)['Stacks'][0]
    latest_project_tag = next((t['Value'] for t in (latest.get('Tags') or []) if t['Key'] == 'Project'), None)
    if latest['StackId'] != expected_stack_id or latest['StackStatus'] != 'ROLLBACK_COMPLETE' or latest_project_tag != project_tag:
        raise RuntimeError('Stack state changed during recovery checks. No deletion submitted.')
    result = aws('cloudformation', 'delete-stack', '--stack-name', expected_stack_id)
    save(directory, 'delete-submitted.json', {'stackId': expected_stack_id, 'response': result})
    print('Waiting for the failed stack deletion; retained storage is left in place...', flush=True)
    aws('cloudformation', 'wait', 'stack-delete-complete', '--stack-name', expected_stack_id)
    print(f'Failed stack removed. Retained resource inventory: {directory / "failed-create-plan.json"}. Retry deploy-cms with the same stack, CMS hostname and deferred-alias flags. Do not remove the old live stack.')


def snapshot_databases(directory, resources):
    for resource in resources:
        if resource['ResourceType'] != 'AWS::RDS::DBInstance':
            continue
        snapshot = 'red-clover-pre-deploy-' + dt.datetime.now(dt.timezone.utc).strftime('%Y%m%d%H%M%S%f')
        receipt = aws('rds', 'create-db-snapshot', '--db-instance-identifier', resource['PhysicalResourceId'], '--db-snapshot-identifier', snapshot)
        save(directory, snapshot + '.json', receipt)
        print(f'Waiting for RDS snapshot {snapshot} before infrastructure/migrations...', flush=True)
        aws('rds', 'wait', 'db-snapshot-available', '--db-snapshot-identifier', snapshot)


def media_versioning_marker(bucket):
    if not re.fullmatch(r'[a-z0-9][a-z0-9.-]{1,61}[a-z0-9]', bucket):
        raise RuntimeError('Invalid media bucket identifier.')
    return (ROOT / '.local').resolve() / f'media-versioning-{bucket}.json'


def wait_for_media_versioning(bucket):
    marker = media_versioning_marker(bucket)
    if not marker.exists():
        return
    state = json.loads(marker.read_text(encoding='utf-8'))
    if state.get('bucket') != bucket or state.get('format') != 1:
        raise RuntimeError('Invalid local media-versioning receipt. Keep CMS stopped and inspect .local before retrying.')
    if aws('s3api', 'get-bucket-versioning', '--bucket', bucket).get('Status') != 'Enabled':
        raise RuntimeError('Media versioning is not enabled after deployment. Keep CMS stopped and inspect the stack update.')
    safe_after = state.get('safeAfter')
    if safe_after is None:
        safe_after = time.time() + 900
        state['safeAfter'] = safe_after
        # Persist atomically BEFORE waiting; retrying the same checkout resumes
        # the interval. A crash during CDK leaves the original pending receipt.
        with tempfile.NamedTemporaryFile(dir=marker.parent, mode='w', encoding='utf-8', delete=False) as temp:
            json.dump(state, temp)
            temp.flush()
            os.fsync(temp.fileno())
            temporary = temp.name
        os.replace(temporary, marker)
    if not isinstance(safe_after, (int, float)) or not 0 < safe_after < 10**11:
        raise RuntimeError('Invalid versioning safe-write timestamp; keep CMS stopped and inspect .local.')
    if time.time() < safe_after:
        print('First media-versioning enablement: keeping CMS stopped for the remaining propagation interval (up to 15 minutes). Retain .local if interrupted.', flush=True)
    while time.time() < safe_after:
        time.sleep(min(30, max(0, safe_after - time.time())))
    marker.unlink()


def preflight_current_contact(out=None):
    ses = aws('sesv2', 'get-account')
    sender = aws('sesv2', 'get-email-identity', '--email-identity', DOMAIN)
    dkim = sender.get('DkimAttributes', {})
    mail_from = sender.get('MailFromAttributes', {})
    if (not ses.get('SendingEnabled') or not sender.get('VerifiedForSendingStatus') or not dkim.get('SigningEnabled')
            or dkim.get('Status') != 'SUCCESS' or (mail_from.get('BehaviorOnMxFailure') == 'REJECT_MESSAGE' and mail_from.get('MailFromDomainStatus') != 'SUCCESS')):
        raise RuntimeError('SES domain/DKIM/MAIL FROM is not ready. Inspect email-status before retrying.')
    task('bootstrap:contact-preflight', extra_env={'RC_SES_SANDBOX': str(not ses.get('ProductionAccessEnabled')).lower()}, out=out)


# A new task definition is normal. Replacement or removal of an existing data
# store, public endpoint, CMS service or login identity needs a separate migration.
EXISTING_APPLICATION_RESOURCES = {
    'AWS::RDS::DBInstance', 'AWS::S3::Bucket', 'AWS::ECR::Repository',
    'AWS::CloudFront::Distribution', 'AWS::ECS::Cluster', 'AWS::ECS::Service',
}
PROTECTED_RESOURCES = EXISTING_APPLICATION_RESOURCES | {
    'AWS::RDS::DBCluster',
    'AWS::ElasticLoadBalancingV2::LoadBalancer', 'AWS::Route53::HostedZone', 'AWS::Route53::RecordSet',
    'AWS::Cognito::UserPool', 'AWS::Cognito::UserPoolClient', 'AWS::Cognito::UserPoolDomain',
    'AWS::SecretsManager::Secret', 'AWS::Backup::BackupVault', 'AWS::KMS::Key',
}


def checked_change_set(stack_id, identifier):
    response = aws('cloudformation', 'describe-change-set', '--stack-name', stack_id, '--change-set-name', identifier)
    arn = response.get('ChangeSetId', '')
    prefix = stack_id.split(':stack/', 1)[0] + ':changeSet/'
    if (response.get('StackId') != stack_id or response.get('Status') != 'CREATE_COMPLETE' or response.get('ExecutionStatus') != 'AVAILABLE'
            or not arn.startswith(prefix) or identifier not in (arn, response.get('ChangeSetName')) or not response.get('Changes') or response.get('NextToken')):
        raise RuntimeError('The prepared change set is unavailable or does not belong to the selected stack.')
    for entry in response['Changes']:
        change = entry.get('ResourceChange', {})
        kind, action = change.get('ResourceType'), change.get('Action')
        if not kind or action not in ('Add', 'Modify', 'Remove') or kind == 'AWS::CloudFormation::Stack':
            raise RuntimeError(f'Change set {arn} contains an unclassified change. Review it before maintenance.')
        if kind in EXISTING_APPLICATION_RESOURCES and action == 'Add':
            raise RuntimeError(f"Change set {arn} proposes an additional {kind} {change.get('LogicalResourceId')}. Review a separate migration before proceeding.")
        if kind in PROTECTED_RESOURCES and (action == 'Remove' or (action == 'Modify' and change.get('Replacement') != 'False')):
            raise RuntimeError(f"Change set {arn} would remove or might replace {kind} {change.get('LogicalResourceId')}. Review a separate migration before proceeding.")
    return arn


def prepare_cms_change(stack_id, tag, count, google, cms_hash, runtime):
    current = stack()
    if not current or current.get('StackId') != stack_id or current.get('StackStatus') not in ('CREATE_COMPLETE', 'UPDATE_COMPLETE'):
        raise RuntimeError('The pinned application stack is missing, changed or busy. Cannot prepare an update.')
    name = 'red-clover-bootstrap-' + uuid.uuid4().hex
    cdk('deploy', tag, count=count, google=google, cms_hash=cms_hash, change_set=name, runtime=runtime)
    arn = checked_change_set(stack_id, name)
    print(f'Checked application change set {arn}', flush=True)
    return arn


def execute_cms_change(stack_id, arn, tag, count, cms_hash):
    checked_change_set(stack_id, arn)
    aws('cloudformation', 'execute-change-set', '--stack-name', stack_id, '--change-set-name', arn, '--disable-rollback')
    aws('cloudformation', 'wait', 'stack-update-complete', '--stack-name', stack_id)
    current = stack()
    params = {p['ParameterKey']: p['ParameterValue'] for p in (current or {}).get('Parameters', [])}
    expected = {'CmsImageTag': tag, 'CmsDesiredCount': str(count), 'CmsApplicationHash': cms_hash}
    if (not current or current['StackId'] != stack_id or current['StackStatus'] != 'UPDATE_COMPLETE'
            or any(params.get(key) != value for key, value in expected.items())):
        raise RuntimeError('The stack has not confirmed the prepared CMS image, count and source. Inspect its Events before continuing.')


def installed_runtime(state):
    definition = state['definition']
    env = {v['name']: v['value'] for v in definition['containerDefinitions'][0].get('environment', [])}
    cpu = definition.get('cpu')
    if cpu not in ('256', '512') or definition.get('memory') != '1024':
        raise RuntimeError('The running CMS sizing differs from the supported 256/512 CPU and 1024 MiB. Review the infrastructure before upgrading.')
    params = {p['ParameterKey']: p['ParameterValue'] for p in state['stack'].get('Parameters', [])}
    gate = env.get('CMS_ADMIN_GATE_ENABLED', state['out'].get('CmsAdminMfaActive', params.get('CmsAdminMfaEnabled', 'false')))
    if (gate not in ('true', 'false') or state['out'].get('CmsAdminMfaActive', gate) != gate
            or params.get('CmsAdminMfaEnabled', gate) != gate or params.get('CmsCpu', cpu) != cpu):
        raise RuntimeError('The installed CMS sizing or admin gate differs from the retained parameters. Reconcile the running service before upgrading.')
    return {'CmsCpu': cpu, 'CmsAdminMfaEnabled': gate}


def deploy_cms(tag, upgrade=False, fresh=False, keep_stopped=False, defer_site_aliases=False, requested_cms_subdomain=None, google=None, expected_stack_id=None):
    if not re.fullmatch(r'[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}', tag) or tag == 'latest':
        raise RuntimeError('Use a distinct release image tag, not latest.')
    if not (ROOT / 'pnpm-lock.yaml').is_file():
        raise RuntimeError('Run pnpm install --no-frozen-lockfile from the project root first and retain pnpm-lock.yaml. The CMS Docker image uses that lockfile with --frozen-lockfile.')
    migrations = ROOT / 'apps/cms/src/migrations'
    if not any(p.name != 'index.ts' for p in migrations.glob('*.ts')):
        raise RuntimeError('No production migration sources found. Preserve deployed migration history, generate and review the appropriate migration first. See docs/AWS.md.')
    directory, rows = backup('deploy-cms')
    current = stack()
    if expected_stack_id and (not current or current['StackId'] != expected_stack_id):
        raise RuntimeError('The bootstrap application stack identity changed. Refusing creation or adoption.')
    if current and not any(t['Key'] == 'Project' and t['Value'] == 'red-clover-astro-payload' for t in current.get('Tags', [])):
        raise RuntimeError('The requested stack name already exists and is not marked as this project. Choose a new --stack name; the unrelated stack was not modified.')
    resources = owned_resources() if current else []
    if current:
        save(directory, 'stack.json', current)
        save(directory, 'template.json', aws('cloudformation', 'get-template', '--stack-name', STACK))
        if current['StackStatus'] == 'ROLLBACK_COMPLETE':
            raise RuntimeError(f'Initial creation rolled back. Use recover-failed-create --stack-id {current["StackId"]} with the same --stack to review removal of this failed instance, then retry. See docs/FAILED-CREATE-RECOVERY.md.')
        if not current['StackStatus'].endswith('_COMPLETE') or current['StackStatus'] in ('ROLLBACK_COMPLETE', 'DELETE_COMPLETE'):
            raise RuntimeError('Resolve the current CloudFormation state before deployment.')
    cms_label = cms_subdomain(current, requested_cms_subdomain)
    google = google_parameters(current, google, require_recaptcha=not keep_stopped)
    # Validate before building/pushing or stopping the existing service. This
    # metadata check never reads the API key or broadens a cross-account trust.
    account = current['StackId'].split(':')[4] if current else aws('sts', 'get-caller-identity')['Account']
    verify_recaptcha_secret_metadata(google, account)
    cms_name = f'{cms_label}.{DOMAIN}'
    print(f'New/current CMS endpoint: https://{cms_name}; stack: {STACK}', flush=True)
    if any(r['LogicalResourceId'].startswith(('SiteApexRecord', 'SiteWwwRecord', 'SiteWwwIpv6Record', 'SiteApexIpv6Record')) for r in resources):
        raise RuntimeError('This stack already owns site DNS. Do not disable that ownership without a retention/import plan; stopping before CDK can remove records.')
    if defer_site_aliases and current and aliases_enabled(current):
        raise RuntimeError('--defer-site-aliases is only for a new or already-staged stack. It cannot detach an existing live site.')
    attach_aliases = False if defer_site_aliases else aliases_enabled(current)
    known_distributions = {r['PhysicalResourceId'] for r in resources if r['ResourceType'] == 'AWS::CloudFront::Distribution'}
    conflicts = [d for d in site_alias_inventory() if d['Id'] not in known_distributions]
    if conflicts:
        save(directory, 'site-alias-owners.json', conflicts)
        print('Existing site alias owners:\n' + json.dumps(conflicts, indent=2), flush=True)
        if attach_aliases:
            raise RuntimeError('Another CloudFront distribution owns apex/www. Retry this new deployment with --defer-site-aliases to prepare the CMS/site without moving those names. See docs/CLOUDFRONT-CUTOVER.md.')
        print('Preparing the new distribution without apex/www. Existing aliases and site DNS remain unchanged.', flush=True)
    if any(r['Name'].rstrip('.').lower() == cms_name for r in rows) and not any(r['LogicalResourceId'].startswith('CmsDnsRecord') for r in resources):
        raise RuntimeError(f'Existing DNS for {cms_name} is not owned by this stack. For a new stack choose an unused --cms-subdomain (for example payload); existing names are never overwritten. See docs/SEPARATE-CMS-HOSTNAME.md.')
    # Only a genuinely absent stack may omit CMS resources. Never remove an
    # existing service/ALB/DNS record by replaying the first-install bootstrap.
    if not current:
        cdk('diff', tag, enabled=False, attach_aliases=attach_aliases, cms_label=cms_label, google=google)
        cdk('deploy', tag, enabled=False, attach_aliases=attach_aliases, cms_label=cms_label, google=google)
    out = outputs()
    prepared = None
    if expected_stack_id:
        from ci_common import application_inventory, verify_database
        installation = application_inventory(current, account, STACK, expected_stack_id)
        verify_database(installation)
        out = installation['out']
        if not out.get('CmsMediaBucketName'):
            raise RuntimeError('The selected stack and active task must identify the CMS media bucket before upgrade.')
        runtime = installed_runtime(installation)
        built_hash = source_hash(ROOT)
        prepared = prepare_cms_change(expected_stack_id, tag, 0, google, built_hash, runtime)
    if current and out.get('CmsServiceName'):
        from ci_common import service
        if len([r for r in resources if r['ResourceType'] == 'AWS::RDS::DBInstance']) != 1:
            raise RuntimeError('An existing CMS release requires one stack-owned database to snapshot.')
        if not keep_stopped and service(out)['desiredCount']:
            preflight_current_contact(out)
    # Tags identify release contents. Never silently replace a pushed image,
    # including before an older mutable repository receives this IaC update.
    existing_image = aws('ecr', 'describe-images', '--repository-name', out['CmsEcrRepositoryName'], '--image-ids', f'imageTag={tag}', missing='ImageNotFoundException')
    if existing_image is not None:
        raise RuntimeError('This image tag already exists. Choose a new unused --image-tag, including when retrying an interrupted release; the existing image was not overwritten.')
    # Set immutability before the FIRST hardened push as well as in CDK; this
    # closes the old mutable-repository race with another release workstation.
    repository = aws('ecr', 'describe-repositories', '--repository-names', out['CmsEcrRepositoryName'])['repositories'][0]
    if repository.get('imageTagMutability') != 'IMMUTABLE':
        save(directory, 'repository-before-immutability.json', repository)
        receipt = aws('ecr', 'put-image-tag-mutability', '--repository-name', out['CmsEcrRepositoryName'], '--image-tag-mutability', 'IMMUTABLE')
        save(directory, 'repository-immutability.json', receipt)
    # Enable scanning before the first hardened push, not only in the later
    # CloudFormation update. Scan findings still require explicit review.
    if not repository.get('imageScanningConfiguration', {}).get('scanOnPush'):
        receipt = aws('ecr', 'put-image-scanning-configuration', '--repository-name', out['CmsEcrRepositoryName'], '--image-scanning-configuration', 'scanOnPush=true')
        save(directory, 'repository-scan-on-push.json', receipt)
    media_was_versioned = bool(current) and bool(out.get('CmsServiceName')) and aws('s3api', 'get-bucket-versioning', '--bucket', out['CmsMediaBucketName']).get('Status') == 'Enabled'
    marker = media_versioning_marker(out['CmsMediaBucketName'])
    if not media_was_versioned and not marker.exists():
        save(marker.parent, marker.name, {'format': 1, 'bucket': out['CmsMediaBucketName'], 'safeAfter': None})
    environment = dict(ENV, ECR_REPOSITORY=out['CmsEcrRepositoryName'], IMAGE_TAG=tag)
    if not prepared:
        built_hash = source_hash(ROOT)
    run(['bash', 'scripts/aws/deploy-cms.sh'], env=environment)
    if source_hash(ROOT) != built_hash:
        raise RuntimeError('CMS source changed during the image build. Choose a new tag and retry before maintenance.')
    if prepared:
        checked_change_set(expected_stack_id, prepared)
        live = application_inventory(stack(), account, STACK, expected_stack_id)
        if (live['out']['CmsTaskDefinitionArn'] != installation['out']['CmsTaskDefinitionArn']
                or live['stack'].get('LastUpdatedTime') != current.get('LastUpdatedTime')):
            raise RuntimeError('Application changed during image preparation. Review the existing deployment before maintenance.')
    else:
        cdk('diff', tag, google=google)
    if current:
        if out.get('CmsClusterName') and out.get('CmsServiceName'):
            from ci_common import assert_no_tasks, inventory_output
            out = inventory_output(out)
            aws('ecs', 'update-service', '--cluster', out['CmsClusterName'], '--service', out['CmsServiceName'], '--desired-count', '0')
            aws('ecs', 'wait', 'services-stable', '--cluster', out['CmsClusterName'], '--services', out['CmsServiceName'])
            assert_no_tasks(out)
        snapshot_databases(directory, resources)
    if prepared:
        execute_cms_change(expected_stack_id, prepared, tag, 0, built_hash)
    else:
        cdk('deploy', tag, google=google, cms_hash=built_hash)
    out = outputs()
    wait_for_media_versioning(out['CmsMediaBucketName'])
    aws('ecs', 'wait', 'services-stable', '--cluster', out['CmsClusterName'], '--services', out['CmsServiceName'])
    task('migrate', require_stopped=True)
    if upgrade:
        task('import:staging', require_stopped=True)
        task('import:staging', apply=True, require_stopped=True)
    if keep_stopped:
        if any(r['ResourceType'] == 'AWS::ECS::Service' for r in resources):
            print('Schema deployed; the existing CMS remains stopped. Preserve its content and credentials. Do not repeat promotion/seed to restart a populated service; follow docs/SECURITY-RELEASE.md.')
        else:
            print('Schema deployed; new CMS remains stopped. Only for a genuinely empty target, run promote-local with your content export before starting the public CMS. Do not seed starter content or create a user first.')
        return
    # Apply the same readiness gate as CI while the service is still stopped.
    # This validates runtime CAPTCHA/SES/private settings without sending mail.
    task('contact:check', require_stopped=True)
    if prepared:
        start = prepare_cms_change(expected_stack_id, tag, 1, google, built_hash, runtime)
        execute_cms_change(expected_stack_id, start, tag, 1, built_hash)
    else:
        cdk('deploy', tag, count=1, google=google)
    aws('ecs', 'wait', 'services-stable', '--cluster', out['CmsClusterName'], '--services', out['CmsServiceName'])
    base_url = cms_url(out)
    from site_release import health
    health(out)
    if out.get('CmsAdminMfaActive') != 'true':
        print('CMS deployed; administration is closed until Cognito/TOTP is enabled. Follow docs/PAYLOAD-EXTERNAL-SECURITY.md to enroll the administrator and activate CmsAdminMfaEnabled. Public content, health and contact remain available.')
    else:
        print(f'CMS deployed. Use Cognito/TOTP, then your existing Payload login at {base_url}/admin. Review Administration → Contact Settings before publish.')


def purge_completed_promotion(bucket, prefix):
    # A simple s3 rm leaves prior versions of the temporary administrator
    # password. Only this newly generated, completed transfer may be purged.
    if not re.fullmatch(r'_promotions/[a-f0-9]{32}/', prefix):
        raise RuntimeError('Refusing cleanup outside one generated promotion prefix.')
    listing = aws('s3api', 'list-object-versions', '--bucket', bucket, '--prefix', prefix)
    objects = []
    for item in listing.get('Versions', []) + listing.get('DeleteMarkers', []):
        if not item['Key'].startswith(prefix):
            raise RuntimeError('Unexpected object outside the promotion prefix; cleanup stopped.')
        objects.append({'Key': item['Key'], 'VersionId': item['VersionId']})
    for index in range(0, len(objects), 1000):
        # Object keys may be long; use a private file rather than overflow the
        # per-argument OS limit while deleting a completed transfer's versions.
        with tempfile.NamedTemporaryFile(dir=ROOT / '.local', mode='w', encoding='utf-8', suffix='.json') as temp:
            json.dump({'Objects': objects[index:index + 1000], 'Quiet': True}, temp)
            temp.flush()
            result = aws('s3api', 'delete-objects', '--bucket', bucket, '--delete', 'file://' + temp.name)
        if result.get('Errors'):
            raise RuntimeError(f'Completed content import, but private staging-version cleanup failed for {prefix}. Inspect AWS permissions; do not repeat the import.')
    remaining = aws('s3api', 'list-object-versions', '--bucket', bucket, '--prefix', prefix)
    if remaining.get('Versions') or remaining.get('DeleteMarkers'):
        raise RuntimeError(f'Private staging objects remain under {prefix}. Do not repeat the completed import; remove this exact prefix only after confirming its task stopped.')


def promote_local(export_directory, keep_stopped=False):
    source = Path(export_directory).resolve()
    manifest_path = source / 'content.json'
    try:
        manifest = json.loads(manifest_path.read_text(encoding='utf-8'))
    except FileNotFoundError as error:
        candidates = [path.parent for path in sorted((ROOT / '.local').glob('content-export*/content.json')) if path.is_file()]
        details = [
            f'No completed content export at {manifest_path}. No content was uploaded and no AWS changes were made.',
            'A previous export may have failed or finished in a timestamped directory. Existing exports were left unchanged.',
        ]
        if candidates:
            details.append('Other local export folders containing content.json (not yet validated or selected):')
            details.extend(f'  {candidate}' for candidate in candidates[:10])
            if len(candidates) > 10:
                details.append(f'  ... and {len(candidates) - 10} more.')
        details.extend([
            'Use the exact folder from a successful Exported ... message with --export-dir, or create a fresh export from the project root:',
            'CMS_DB_PUSH=false CMS_EXPORT_DIR="$PWD/.local/content-export-$(date +%Y%m%d-%H%M%S)" pnpm --filter @red-clover/cms content:export',
            'Wait for successful completion, then pass the printed directory to promote-local. Add --keep-stopped to import without starting the public CMS.',
        ])
        raise RuntimeError('\n'.join(details)) from error
    except json.JSONDecodeError as error:
        raise RuntimeError(f'Invalid JSON in {manifest_path}; use a completed export or create a fresh one. No content was uploaded and no AWS changes were made.') from error
    if not isinstance(manifest, dict) or manifest.get('format') != 1 or not all(isinstance(manifest.get(k), list) for k in ('pages', 'latestPages', 'studies', 'media')):
        raise RuntimeError('Invalid content export; use the current content:export command.')
    files = []
    for asset in manifest['media']:
        candidate = (source / asset['file']).resolve()
        if not candidate.is_relative_to(source) or candidate.is_symlink() or not candidate.is_file():
            raise RuntimeError('An exported media file is missing or outside the export directory.')
        data = candidate.read_bytes()
        if len(data) != asset['bytes'] or len(data) > 64 * 1024 * 1024 or hashlib.sha256(data).hexdigest() != asset['sha256']:
            raise RuntimeError('Exported media checksum/size mismatch. Create a fresh export.')
        files.append((candidate, asset['file']))
    current = stack()
    if not current or not any(t['Key'] == 'Project' and t['Value'] == 'red-clover-astro-payload' for t in current.get('Tags', [])):
        raise RuntimeError('Target is not a stack tagged for this project. No content was uploaded.')
    out = outputs()
    base_url = cms_url(out)
    services = aws('ecs', 'describe-services', '--cluster', out['CmsClusterName'], '--services', out['CmsServiceName'])
    if services.get('failures') or len(services.get('services', [])) != 1:
        raise RuntimeError('CMS service not found.')
    service = services['services'][0]
    if any(service.get(k, 0) for k in ('desiredCount', 'runningCount', 'pendingCount')):
        raise RuntimeError('CMS must remain stopped. Deploy with --keep-stopped before promoting local content.')
    definition = aws('ecs', 'describe-task-definition', '--task-definition', service['taskDefinition'])['taskDefinition']
    container = next(c for c in definition['containerDefinitions'] if c['name'] == 'CmsContainer')
    if {item['name']: item['value'] for item in container.get('environment', [])}.get('CMS_PUBLIC_URL') != base_url:
        raise RuntimeError('The deployed CMS task origin does not match this stack CmsUrl. Deploy the current CMS configuration before importing content.')
    image = container['image']
    tag = image.rsplit(':', 1)[-1]
    if '@' in image or not re.fullmatch(r'[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}', tag):
        raise RuntimeError('Expected the tagged CMS image created by deploy-cms.')
    name = input('Production administrator name: ').strip()
    email = input('Production administrator email: ').strip()
    password = getpass.getpass('New production administrator password (16+ characters): ')
    if not name or not re.fullmatch(r'[^\s@]+@[^\s@]+\.[^\s@]+', email) or len(password) < 16 or password != getpass.getpass('Repeat password: '):
        raise RuntimeError('Administrator details/password confirmation are invalid. Nothing was imported.')
    request = json.dumps({'content': manifest, 'admin': {'name': name, 'email': email, 'password': password}}, ensure_ascii=False).encode('utf-8')
    if len(request) > 25 * 1024 * 1024:
        raise RuntimeError('Content manifest exceeds the 25 MiB import limit.')
    directory, _ = backup('promote-local')
    prefix = '_promotions/' + uuid.uuid4().hex + '/'
    bucket = out['CmsMediaBucketName']
    save(directory, 'transfer.json', {'bucket': bucket, 'prefix': prefix, 'source': str(source), 'stack': STACK})
    from ci_common import assert_no_tasks, inventory_output
    assert_no_tasks(inventory_output(out))
    snapshot_databases(directory, owned_resources())
    print('Uploading the private content package; the administrator password is never passed in task overrides or logs.', flush=True)
    for candidate, key in files:
        run(['aws', 's3', 'cp', str(candidate), f's3://{bucket}/{prefix}{key}', '--sse', 'AES256', '--only-show-errors', '--profile', PROFILE, '--region', REGION])
    # The private temporary file is unlinked even when upload fails. Staged S3
    # data is retained on task failure/timeout so an active task is not broken.
    with tempfile.NamedTemporaryFile(dir=directory, suffix='.json') as temp:
        temp.write(request)
        temp.flush()
        run(['aws', 's3', 'cp', temp.name, f's3://{bucket}/{prefix}request.json', '--sse', 'AES256', '--only-show-errors', '--profile', PROFILE, '--region', REGION])
    print(f'Private staged package: s3://{bucket}/{prefix} — remove only after the task has stopped if this command fails.', flush=True)
    task('content:import', require_stopped=True, extra_env={'CONTENT_IMPORT_KEY': prefix + 'request.json', 'CONTENT_IMPORT_SHA256': hashlib.sha256(request).hexdigest()})
    # Only this generated staging prefix is removed; actual uploaded media has
    # different keys and remains in the bucket.
    purge_completed_promotion(bucket, prefix)
    if keep_stopped:
        print(f'Local content imported; CMS remains stopped. Keep the administrator credentials entered for this import. Finish the pending application update before starting {base_url}/admin. See docs/POST-IMPORT-LAUNCH.md; do not repeat the content import to start the service.')
        return
    cdk('deploy', tag, count=1)
    aws('ecs', 'wait', 'services-stable', '--cluster', out['CmsClusterName'], '--services', out['CmsServiceName'])
    from site_release import health
    health(out)
    print(f'Local content imported and CMS started: {base_url}/admin. Review and enable Contact Settings. For a deferred-alias launch, use publish --stage-only followed by cutover-site; otherwise use publish. See docs/FIRST-LAUNCH.md.')


def start_imported_admin(stack_id):
    """Start the existing staged revision so its owner can finish private settings."""
    from ci_common import assert_no_tasks, infra_hash
    from site_release import health
    current = stack()
    out = outputs()
    if (not current or current['StackId'] != stack_id or current['StackStatus'] not in ('CREATE_COMPLETE', 'UPDATE_COMPLETE')
            or aliases_enabled(current) or out.get('CmsAdminMfaActive') != 'true' or out.get('ApplicationInfraHash') != infra_hash()):
        raise RuntimeError('This command requires the exact healthy staged stack, current infrastructure and active Cognito administrator gate.')
    config = aws('cloudfront', 'get-distribution', '--id', out['SiteDistributionId'])['Distribution']['DistributionConfig']
    if config.get('Aliases', {}).get('Quantity') != 0:
        raise RuntimeError('The staged distribution already has site aliases.')
    stored = {p['ParameterKey']: p['ParameterValue'] for p in current['Parameters']}
    if stored.get('CmsDesiredCount') != '0' or stored.get('CmsApplicationHash') != source_hash(ROOT):
        raise RuntimeError('First deploy the reviewed CMS revision with --keep-stopped on this staged installation.')
    google_parameters(current, require_recaptcha=True)
    assert_no_tasks(out)
    task('bootstrap:staged-preflight', require_stopped=True)
    assert_no_tasks(out)
    if stack() != current:
        raise RuntimeError('Stack changed during first-launch preflight.')
    parameters = [{'ParameterKey': key, **({'ParameterValue': '1'} if key == 'CmsDesiredCount' else {'UsePreviousValue': True})} for key in stored]
    aws('cloudformation', 'update-stack', '--stack-name', stack_id, '--use-previous-template', '--parameters', json.dumps(parameters),
        '--capabilities', 'CAPABILITY_NAMED_IAM', '--disable-rollback')
    aws('cloudformation', 'wait', 'stack-update-complete', '--stack-name', stack_id)
    health(out)
    print(f'Open {cms_url(out)}/admin with Cognito and Payload. Configure Contact Settings and run check-contact before publication.')


def cutover_target():
    current = stack()
    if not current or not any(t['Key'] == 'Project' and t['Value'] == 'red-clover-astro-payload' for t in current.get('Tags', [])):
        raise RuntimeError('The target must be the new stack tagged for this project.')
    if current['StackStatus'] not in ('CREATE_COMPLETE', 'UPDATE_COMPLETE', 'UPDATE_ROLLBACK_COMPLETE'):
        raise RuntimeError('Wait for or resolve the current CloudFormation operation before cutover. Do not roll back transferred aliases blindly.')
    out = {o['OutputKey']: o['OutputValue'] for o in current.get('Outputs', [])}
    if not any(p['ParameterKey'] == 'SiteAliasesEnabled' for p in current.get('Parameters', [])):
        raise RuntimeError('Deploy the updated infrastructure with SiteAliasesEnabled before planning a transfer.')
    if not any(r['ResourceType'] == 'AWS::CloudFront::Distribution' and r['PhysicalResourceId'] == out['SiteDistributionId'] for r in owned_resources()):
        raise RuntimeError('The target distribution is not owned by the selected project stack.')
    target = aws('cloudfront', 'get-distribution', '--id', out['SiteDistributionId'])
    dist = target['Distribution']
    config = dist['DistributionConfig']
    if dist['Status'] != 'Deployed' or not config['Enabled'] or not config['IsIPV6Enabled']:
        raise RuntimeError('The target CloudFront distribution must be deployed, enabled and IPv6-enabled.')
    if set(config.get('Aliases', {}).get('Items', [])) - {n.rstrip('.') for n in NAMES}:
        raise RuntimeError('Unexpected aliases on the target distribution; review its ownership before cutover.')
    certificate = config.get('ViewerCertificate', {}).get('ACMCertificateArn')
    if not certificate:
        raise RuntimeError('The target needs its ACM certificate before an alias transfer.')
    cert = aws('acm', 'describe-certificate', '--certificate-arn', certificate)['Certificate']
    if cert['Status'] != 'ISSUED' or not {n.rstrip('.') for n in NAMES}.issubset(set(cert.get('SubjectAlternativeNames', []))):
        raise RuntimeError('The target certificate must be issued and explicitly cover apex/www.')
    # A staged release must exist before domain routing changes. The operator
    # also reviews its CloudFront URL before approving the saved transfer plan.
    head = aws('s3api', 'head-object', '--bucket', out['SiteBucketName'], '--key', 'index.html')
    if not head.get('ContentLength'):
        raise RuntimeError('Stage the site first with publish --stage-only.')
    with urllib.request.urlopen('https://' + dist['DomainName'] + '/', timeout=30) as response:
        if response.status != 200 or 'text/html' not in response.headers.get('Content-Type', ''):
            raise RuntimeError('The staged CloudFront home page is not serving HTML successfully.')
    return current, out, target


def alias_verification_changes(rows, target_domain, aliases):
    """Plan only the TXT proof needed by AssociateAlias, preserving other values."""
    target_domain = target_domain.rstrip('.').lower()
    if not re.fullmatch(r'd[a-z0-9]+\.cloudfront\.net', target_domain):
        raise RuntimeError('Unexpected CloudFront verification target; no DNS changes submitted.')
    allowed = {DOMAIN: '_.' + DOMAIN + '.', 'www.' + DOMAIN: '_www.' + DOMAIN + '.'}
    changes, rollback, required = [], [], []
    for alias in aliases:
        if alias not in allowed:
            raise RuntimeError('Ownership verification is restricted to this site apex/www.')
        name = allowed[alias]
        at_name = [r for r in rows if r['Name'].rstrip('.').lower() == name.rstrip('.')]
        if any(r['Type'] in ('CNAME', 'NS') for r in at_name):
            raise RuntimeError(f'{name} has a CNAME or delegation. Resolve that conflict before preparing alias verification.')
        existing = [r for r in at_name if r['Type'] == 'TXT']
        if len(existing) > 1 or any(set(r) - {'Name', 'Type', 'TTL', 'ResourceRecords'} for r in existing):
            raise RuntimeError(f'{name} uses a routing policy or other non-plain TXT settings; refusing to replace them.')
        value = {'Value': json.dumps(target_domain)}
        required.append({'Name': name, 'Type': 'TXT', 'Value': target_domain})
        old = existing[0] if existing else None
        if old and value in old.get('ResourceRecords', []):
            continue
        if old:
            # Append only our proof: retain every existing value and its TTL.
            new = {**old, 'ResourceRecords': [*old['ResourceRecords'], value]}
            changes.append({'Action': 'DELETE', 'ResourceRecordSet': old})
        else:
            new = {'Name': name, 'Type': 'TXT', 'TTL': 300, 'ResourceRecords': [value]}
        # Exact DELETE/CREATE is atomic and rejects concurrent record changes.
        changes.append({'Action': 'CREATE', 'ResourceRecordSet': new})
        rollback.append({'Action': 'DELETE', 'ResourceRecordSet': new})
        if old:
            rollback.append({'Action': 'CREATE', 'ResourceRecordSet': old})
    return changes, rollback, required


def cutover_site(plan_path=None, apply=False):
    if apply and not plan_path:
        raise RuntimeError('First run cutover-site to save/review a plan, then supply that --plan with --apply.')
    current, out, target = cutover_target()
    account = aws('sts', 'get-caller-identity')['Account']
    target_id = out['SiteDistributionId']
    inventory = site_alias_inventory()
    owners = {alias: [d['Id'] for d in inventory if alias in d.get('Aliases', {}).get('Items', [])] for alias in (n.rstrip('.') for n in NAMES)}
    if any(len(ids) != 1 for ids in owners.values()):
        raise RuntimeError('This transfer requires one visible same-account standard distribution owner for each alias. Inspect site-aliases; cross-account, unassigned and tenant domains need separate handling.')
    directory, rows = backup('alias-cutover-apply' if apply else 'alias-cutover-plan')
    dns_changes, dns_rollback = site_dns_changes(rows, target['Distribution']['DomainName'] + '.')
    save(directory, 'site-plan.json', {'Changes': dns_changes})
    save(directory, 'site-rollback.json', {'Changes': dns_rollback})
    if not plan_path:
        plan = {'format': 1, 'account': account, 'profile': PROFILE, 'region': REGION, 'stack': STACK,
                'targetDistributionId': target_id, 'targetDomainName': target['Distribution']['DomainName'],
                'siteRecordsBefore': address_records(rows),
                'moves': [{'alias': alias, 'sourceDistributionId': ids[0]} for alias, ids in owners.items()]}
        plan_path = save(directory, 'alias-plan.json', plan)
    else:
        plan_path = Path(plan_path).resolve()
        plan = json.loads(plan_path.read_text(encoding='utf-8'))
    expected = {'format': 1, 'account': account, 'profile': PROFILE, 'region': REGION, 'stack': STACK,
                'targetDistributionId': target_id, 'targetDomainName': target['Distribution']['DomainName']}
    if any(plan.get(k) != v for k, v in expected.items()):
        raise RuntimeError('The plan does not match this account, profile, stack and target distribution.')
    moves = plan.get('moves', [])
    if len(moves) != 2 or {m.get('alias') for m in moves} != {n.rstrip('.') for n in NAMES} or any(not re.fullmatch(r'[A-Z0-9]+', m.get('sourceDistributionId', '')) for m in moves):
        raise RuntimeError('The plan must describe exactly the apex/www transfers.')
    for move in moves:
        if owners[move['alias']][0] not in (move['sourceDistributionId'], target_id):
            raise RuntimeError('An alias owner changed since planning; no transfers were attempted.')
    pending_aliases = [m['alias'] for m in moves if owners[m['alias']][0] != target_id]
    proof_changes, proof_rollback, proof_required = alias_verification_changes(rows, target['Distribution']['DomainName'], pending_aliases)
    # Derive from the validated target so original format-1 plans remain usable.
    # Keep proof changes separate from the apex/www address plan and rollback.
    save(directory, 'alias-verification-plan.json', {'Required': proof_required, 'Changes': proof_changes})
    save(directory, 'alias-verification-rollback.json', {'Changes': proof_rollback})
    # Allow a retry after DNS was already applied, but never overwrite other
    # intervening site-address changes. Mail records need not be frozen.
    if address_records(rows) != plan.get('siteRecordsBefore') and dns_changes:
        raise RuntimeError('Apex/www DNS changed since planning. Inspect the records and create a fresh plan before continuing.')
    save(directory, 'plan-used.json', plan)
    save(directory, 'stack.json', current)
    save(directory, 'template.json', aws('cloudformation', 'get-template', '--stack-name', STACK))
    for distribution_id in sorted({target_id, *(m['sourceDistributionId'] for m in moves)}):
        data = aws('cloudfront', 'get-distribution', '--id', distribution_id)
        if data['Distribution']['ARN'].split(':')[4] != account:
            raise RuntimeError('Cross-account moves are not supported by this cutover workflow.')
        save(directory, f'distribution-{distribution_id}.json', data)
    print(json.dumps(plan, indent=2), flush=True)
    if proof_required:
        print('CloudFront ownership TXT verification (existing values retained):\n' + json.dumps(proof_required, indent=2), flush=True)
    print('Alias transfer changes live routing as it propagates, before Route 53 cutover. Apex and www move separately. Existing distribution/origins and mail DNS are retained.', flush=True)
    if not apply:
        command = ['python3', 'scripts/aws/deploy.py', '--profile', PROFILE, '--stack', STACK, 'cutover-site', '--plan', str(plan_path), '--apply']
        print('Review the staged site and plan, then run:\n' + shlex.join(command))
        return
    task('contact:check')
    if address_records(records()) != address_records(rows):
        raise RuntimeError('Site DNS changed while checking readiness. No alias transfers were attempted; review/replan the cutover.')
    print(f'Applying reviewed alias plan; backup: {directory}', flush=True)
    try:
        if proof_required:
            print('Preparing scoped CloudFront ownership TXT records before alias transfer...', flush=True)
            changes_apply(directory, proof_changes, 'alias-verification-applied.json')
            # INSYNC covers Route 53 authoritative servers, not CloudFront caches.
            # On a retry no TXT write is needed when the target proof is present.
            remaining, _, _ = alias_verification_changes(records(), target['Distribution']['DomainName'], pending_aliases)
            if remaining:
                raise RuntimeError('CloudFront TXT verification records changed during preparation; inspect before retrying.')
        if address_records(records()) != address_records(rows):
            raise RuntimeError('Site address records changed during TXT preparation; no alias transfers were attempted.')
        for move in moves:
            alias, source_id = move['alias'], move['sourceDistributionId']
            live_target = aws('cloudfront', 'get-distribution', '--id', target_id)['Distribution']
            if alias in live_target['DistributionConfig'].get('Aliases', {}).get('Items', []):
                print(f'{alias} is already on the target; retaining it.')
                continue
            source = aws('cloudfront', 'get-distribution', '--id', source_id)['Distribution']
            if source['Status'] != 'Deployed' or alias not in source['DistributionConfig'].get('Aliases', {}).get('Items', []):
                raise RuntimeError(f'The planned owner of {alias} changed or is still deploying. Wait and inspect before retrying.')
            print(f'Transferring {alias} from {source_id} to {target_id}...', flush=True)
            try:
                receipt = aws('cloudfront', 'associate-alias', '--target-distribution-id', target_id, '--alias', alias)
            except RuntimeError as error:
                if 'Invalid or missing alias DNS TXT records' in str(error):
                    raise RuntimeError(f'CloudFront still cannot validate the TXT proof for {alias}. The scoped Route 53 proof records were prepared, but cached missing answers or DNS delegation may still prevent public lookup. Leave the proof records in place, verify them with dig (see docs/ALIAS-TXT-RECOVERY.md), and retry this same saved plan after they are publicly visible. No automatic alias rollback was attempted.') from error
                raise
            save(directory, f'transfer-{alias}.json', {'alias': alias, 'source': source_id, 'target': target_id, 'receipt': receipt})
            aws('cloudfront', 'wait', 'distribution-deployed', '--id', target_id)
            aws('cloudfront', 'wait', 'distribution-deployed', '--id', source_id)
            transferred = aws('cloudfront', 'get-distribution', '--id', target_id)['Distribution']
            if alias not in transferred['DistributionConfig'].get('Aliases', {}).get('Items', []):
                raise RuntimeError(f'Transfer of {alias} did not appear on the target; inspect before retrying.')
        # Reconcile only this parameter using the exact deployed template. No
        # image rebuild, CMS restart, or unrelated local infrastructure edit.
        current = stack()
        if not aliases_enabled(current):
            parameters = [{'ParameterKey': p['ParameterKey'], **({'ParameterValue': 'true'} if p['ParameterKey'] == 'SiteAliasesEnabled' else {'UsePreviousValue': True})} for p in current['Parameters']]
            result = aws('cloudformation', 'update-stack', '--stack-name', STACK, '--use-previous-template', '--parameters', json.dumps(parameters), '--capabilities', 'CAPABILITY_NAMED_IAM', '--disable-rollback')
            save(directory, 'alias-parameter-update.json', result)
            aws('cloudformation', 'wait', 'stack-update-complete', '--stack-name', STACK)
        aws('cloudfront', 'wait', 'distribution-deployed', '--id', target_id)
        site_dns(apply=True, expected_records=address_records(rows))
    except (RuntimeError, OSError, KeyError) as error:
        raise RuntimeError(f'Cutover stopped and may be partially applied: {error}. Backups: {directory}. Preserve the original plan {plan_path}; after inspecting/settling AWS operations, retry that same plan. No automatic alias rollback was attempted.') from error
    print(f'Cutover complete: https://{DOMAIN}. Keep the old distribution for rollback and remove these aliases from its old IaC before any future redeployment.')


def publish(stage_only=False, manage_dns=True):
    directory, _ = backup('publish')
    out = outputs()
    import site_release
    public = site_release.public_config(out)
    dist = aws('cloudfront', 'get-distribution', '--id', out['SiteDistributionId'])['Distribution']
    names = {n.rstrip('.') for n in NAMES}
    live_aliases = names.intersection(dist['DistributionConfig'].get('Aliases', {}).get('Items', []))
    if stage_only and live_aliases:
        raise RuntimeError('The target already serves a site alias. A stage-only upload would change live content; use publish or finish the saved cutover plan.')
    if not stage_only and live_aliases != names:
        raise RuntimeError('The staged target does not own both aliases yet. Use publish --stage-only, review the preview, then cutover-site. See docs/CLOUDFRONT-CUTOVER.md.')
    if not stage_only and not aliases_enabled(stack()):
        raise RuntimeError('Aliases were moved but their CloudFormation parameter is still staged. Resume the original cutover-site plan before publishing.')
    parameters = {p['ParameterKey']: p['ParameterValue'] for p in stack()['Parameters']}
    if parameters.get('CmsApplicationHash') != source_hash(ROOT):
        raise RuntimeError('CMS/shared source differs from the running application. Release the CMS before publishing the site.')
    task('contact:check')
    site_release.build(public)
    origin = 'https://' + (dist['DomainName'] if stage_only else DOMAIN)
    site_release.upload(out, ROOT / 'apps/site/dist', origin)
    if stage_only:
        print(f"Staged site: https://{dist['DomainName']}/. Review it, then run cutover-site to prepare the transfer plan. No aliases or DNS records were changed.")
        return
    if manage_dns:
        site_dns(apply=True)
    print(f'Published https://{DOMAIN}. Submit one real contact enquiry and confirm receipt/Reply-To. DNS backup: {directory}')


def main():
    global PROFILE, STACK
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--profile', default='saas-admin')
    parser.add_argument('--stack', help='Explicit existing project stack. No stack is selected implicitly for deployment, content, or cutover operations.')
    commands = parser.add_subparsers(dest='command', required=True)
    for name in ('backup-dns', 'setup-email', 'email-status', 'check-contact', 'site-aliases'):
        commands.add_parser(name)
    publishing = commands.add_parser('publish')
    publishing.add_argument('--stage-only', action='store_true', help='Upload/preview on the new distribution without changing aliases or site DNS.')
    cutover = commands.add_parser('cutover-site')
    cutover.add_argument('--plan', help='Saved alias-plan.json to review or apply; omit to create a plan.')
    cutover.add_argument('--apply', action='store_true', help='Apply the reviewed saved plan; this changes live site routing.')
    dns = commands.add_parser('site-dns')
    dns.add_argument('--apply', action='store_true')
    recovery = commands.add_parser('release-stale-cms-dns', help='Plan removal of one stale CMS ELB A alias; never called automatically by deploy-cms.')
    recovery.add_argument('--plan', help='Saved cms-dns-plan.json to review or apply; omit to create a plan.')
    recovery.add_argument('--apply', action='store_true', help='Release only the exact stale CMS record in the reviewed plan.')
    failed_create = commands.add_parser('recover-failed-create', help='Back up/review removal of a rolled-back initial stack; retain storage and never touch the old site.')
    failed_create.add_argument('--stack-id', required=True, help='Exact failed stack ARN to prevent deleting a recreated same-name stack.')
    failed_create.add_argument('--apply', action='store_true', help='After fresh checks/backups, remove only the reviewed ROLLBACK_COMPLETE stack.')
    cms = commands.add_parser('deploy-cms')
    cms.add_argument('--image-tag', required=True)
    cms.add_argument('--upgrade-content', action='store_true')
    cms.add_argument('--fresh', action='store_true', help='Refuse an existing stack without this project ownership tag.')
    cms.add_argument('--keep-stopped', action='store_true', help='After migrations, leave the CMS stopped for first-launch content import.')
    cms.add_argument('--defer-site-aliases', action='store_true', help='Prepare a new stack while the old CloudFront distribution retains apex/www.')
    cms.add_argument('--cms-subdomain', help='Unused CMS label for a NEW stack, e.g. payload. Later commands retain the stack CmsUrl; existing hostnames cannot be renamed here.')
    cms.add_argument('--recaptcha-site-key', help='Public score-based reCAPTCHA site key. Omit to retain the selected stack value.')
    cms.add_argument('--recaptcha-project-id', help='Google Cloud project ID that owns the reCAPTCHA key. Omit to retain.')
    cms.add_argument('--recaptcha-api-key-secret-arn', help='Existing same-account/region Secrets Manager ARN containing the restricted Google API key. Never pass the key itself.')
    cms.add_argument('--recaptcha-min-score', help='Minimum accepted score, between 0.1 and 1. Default for a new stack: 0.5.')
    cms.add_argument('--gtm-id', help='Public GTM container ID. Set together with --ga4-id; omit both to retain, or pass both empty to disable analytics.')
    cms.add_argument('--ga4-id', help='Public GA4 measurement ID. Set together with --gtm-id.')
    staged_admin = commands.add_parser('start-imported-admin', help='Open the protected administrator on an already imported, stopped, pre-cutover installation.')
    staged_admin.add_argument('--stack-id', required=True)
    promotion = commands.add_parser('promote-local')
    promotion.add_argument('--export-dir', default='.local/content-export', help='Exact directory containing content.json from a successful content:export run.')
    promotion.add_argument('--keep-stopped', action='store_true', help='Import content and create the administrator, leaving the CMS service stopped.')
    # An explicit operator command, never invoked by deployment automatically.
    commands.add_parser('seed-empty-cms')
    args = parser.parse_args()
    PROFILE = args.profile
    if not args.stack and args.command not in ('backup-dns', 'setup-email', 'email-status', 'site-aliases', 'release-stale-cms-dns'):
        raise RuntimeError('Pass --stack with the existing project stack, for example --stack RedCloverWebsiteStack. No deployment target is selected by default.')
    # Zone-wide read/setup commands do not use a stack; retain a harmless label
    # internally without turning it into a default deployment target.
    args.stack = args.stack or 'RedCloverInfraStack'
    if not re.fullmatch(r'[A-Za-z][A-Za-z0-9-]{0,127}', args.stack):
        raise RuntimeError('Invalid CloudFormation stack name.')
    STACK = args.stack
    ENV.update(AWS_PROFILE=PROFILE, AWS_REGION=REGION, AWS_DEFAULT_REGION=REGION, AWS_PAGER='', RED_CLOVER_STACK_NAME=STACK)
    for key in ('AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY', 'AWS_SESSION_TOKEN'):
        ENV.pop(key, None)
    os.umask(0o077)
    if args.command == 'backup-dns': backup('manual')
    elif args.command == 'setup-email': setup_email()
    elif args.command == 'email-status': email_status()
    elif args.command == 'site-dns': site_dns(args.apply)
    elif args.command == 'release-stale-cms-dns': release_stale_cms_dns(args.plan, args.apply)
    elif args.command == 'recover-failed-create': recover_failed_create(args.stack_id, args.apply)
    elif args.command == 'deploy-cms': deploy_cms(args.image_tag, args.upgrade_content, args.fresh, args.keep_stopped, args.defer_site_aliases, args.cms_subdomain, {
        'RecaptchaSiteKey': args.recaptcha_site_key, 'RecaptchaProjectId': args.recaptcha_project_id,
        'RecaptchaApiKeySecretArn': args.recaptcha_api_key_secret_arn, 'RecaptchaMinScore': args.recaptcha_min_score,
        'GoogleTagManagerId': args.gtm_id, 'GoogleAnalyticsMeasurementId': args.ga4_id,
    })
    elif args.command == 'start-imported-admin': start_imported_admin(args.stack_id)
    elif args.command == 'promote-local': promote_local(args.export_dir, args.keep_stopped)
    elif args.command == 'check-contact': task('contact:check')
    elif args.command == 'seed-empty-cms': task('seed')
    elif args.command == 'site-aliases': print(json.dumps({'account': aws('sts', 'get-caller-identity')['Account'], 'distributions': site_alias_inventory()}, indent=2))
    elif args.command == 'cutover-site': cutover_site(args.plan, args.apply)
    elif args.command == 'publish': publish(args.stage_only)


if __name__ == '__main__':
    try:
        main()
    except (RuntimeError, subprocess.CalledProcessError, OSError, KeyError) as error:
        print(f'Deployment stopped: {error}', file=sys.stderr)
        sys.exit(1)
