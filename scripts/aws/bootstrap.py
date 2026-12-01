#!/usr/bin/env python3
"""Bootstrap a business GitHub repository against Red Clover's existing live AWS stack."""
import argparse
import fcntl
import getpass
import hashlib
import json
import os
import re
import shutil
import subprocess
import tempfile
from pathlib import Path
import sys
import time
import uuid

import deploy as d
from bootstrap_github import ENVIRONMENTS, GitHub, check_name, prepare_source
from ci_common import UpgradeRequired, application_inventory, check_release_resources, configure, healthy_stack, release_contract, rollout_decision
from github_iam import inventory_template, make_template
from release_source import source_hash
import site_release

WORK = d.ROOT / '.local' / 'ci-bootstrap'


def output_map(stack):
    return {p['OutputKey']: p['OutputValue'] for p in stack.get('Outputs', [])}


def live_target(args, expected_id=None):
    if d.aws('sts', 'get-caller-identity')['Account'] != args.account:
        raise RuntimeError('AWS profile does not belong to --account.')
    return application_inventory(healthy_stack(), args.account, args.stack, expected_id or args.stack_id)


def binding(args, stack_id, repo, subject=None):
    response = d.aws('cloudformation', 'describe-stacks', '--stack-name', args.roles_stack, missing='does not exist')
    if not response:
        return {}
    support = response['Stacks'][0]
    out = output_map(support)
    if (support['StackStatus'] not in ('CREATE_COMPLETE', 'UPDATE_COMPLETE') or out.get('ApplicationStackId') != stack_id
            or out.get('BusinessRepository') != repo or not subject or out.get('OidcSubject') != subject):
        raise RuntimeError('Existing IAM support stack has a different application/repository/OIDC binding or needs recovery. Inspect its outputs before continuing.')
    return support


def oidc_subject(meta):
    owner, name = meta['full_name'].split('/')
    return f"repo:{owner}@{meta['owner']['id']}/{name}@{meta['id']}:environment:production"


def oidc_provider(account):
    issuer = 'token.actions.githubusercontent.com'
    arn = f'arn:aws:iam::{account}:oidc-provider/{issuer}'
    current = d.aws('iam', 'get-open-id-connect-provider', '--open-id-connect-provider-arn', arn, missing='NoSuchEntity')
    if current is None:
        d.aws('iam', 'create-open-id-connect-provider', '--url', 'https://' + issuer, '--client-id-list', 'sts.amazonaws.com')
    else:
        if current['Url'].removeprefix('https://') != issuer:
            raise RuntimeError('Unexpected OIDC provider issuer.')
        if 'sts.amazonaws.com' not in current['ClientIDList']:
            d.aws('iam', 'add-client-id-to-open-id-connect-provider', '--open-id-connect-provider-arn', arn, '--client-id', 'sts.amazonaws.com')
    return arn


def secret_arn(name, create=False):
    if not re.fullmatch(r'[A-Za-z0-9/_+=.@-]{1,512}', name):
        raise ValueError('Invalid Secrets Manager name.')
    known = d.aws('secretsmanager', 'describe-secret', '--secret-id', name, missing='ResourceNotFoundException')
    if known:
        return known['ARN']
    if not create:
        return None
    if not sys.stdin.isatty():
        raise RuntimeError('Use an interactive terminal to create the reCAPTCHA secret, or supply the existing secret ARN.')
    value = getpass.getpass('Restricted Google reCAPTCHA API key (hidden): ')
    if not re.fullmatch(r'[A-Za-z0-9_-]{20,200}', value):
        raise ValueError('Expected a nonempty raw Google API key.')
    proc = subprocess.run(['aws', 'secretsmanager', 'create-secret', '--name', name, '--secret-string', 'file:///dev/stdin',
                           '--region', d.REGION, '--profile', d.PROFILE, '--output', 'json', '--no-cli-pager'],
                          env=d.ENV, input=value, text=True, capture_output=True)
    if proc.returncode:
        raise RuntimeError('Secrets Manager create-secret failed. Check the profile, account and secret name.')
    return json.loads(proc.stdout)['ARN']


def upgrade(args, current, google, tree):
    if not args.upgrade_stack:
        raise RuntimeError('This installation needs the one-time workstation infrastructure update. Rerun with --upgrade-stack after reviewing the CDK changes.')
    for command in ('npm', 'npx', 'docker'):
        if not shutil.which(command):
            raise RuntimeError(f'Install {command} before the one-time stack update.')
    d.run(['docker', 'info', '--format', '{{.ServerVersion}}'])
    original = d.ROOT
    with tempfile.TemporaryDirectory(dir=WORK, prefix='reviewed-') as temporary:
        checkout = Path(temporary) / 'source'
        d.run(['git', 'clone', '--quiet', '--no-tags', '--depth=1', '--branch', 'main', original.as_uri(), str(checkout)])
        if d.run(['git', 'rev-parse', 'HEAD^{tree}'], cwd=checkout, capture=True).stdout.strip() != tree:
            raise RuntimeError('Local main no longer matches the source checked on GitHub.')
        # The local CDK/image build sees only committed bytes. Keep receipts
        # and media-versioning propagation state on the operator workstation.
        (checkout / '.local').symlink_to(original / '.local', target_is_directory=True)
        try:
            d.ROOT = checkout
            d.run(['npm', '--prefix', 'infra', 'ci'], env=d.build_process_environment())
            checked = live_target(args, current['StackId'])['stack']
            if checked.get('LastUpdatedTime') != current.get('LastUpdatedTime') or checked.get('Parameters') != current.get('Parameters'):
                raise RuntimeError('Application configuration changed while preparing the workstation deployment.')
            tag = 'bootstrap-' + uuid.uuid4().hex[:20]
            d.deploy_cms(tag, google=google, expected_stack_id=current['StackId'])
        finally:
            d.ROOT = original


def role_template(state, repository, subject, provider, support, inventory_only):
    proposed = (inventory_template(state, repository, subject, provider) if inventory_only else
                make_template(state, repository, subject, provider, d.REGION))
    if not support:
        return proposed
    source = d.aws('cloudformation', 'get-template', '--stack-name', support['StackId'], '--template-stage', 'Original')['TemplateBody']
    original = json.loads(source) if isinstance(source, str) else source
    if not isinstance(original, dict) or not isinstance(original.get('Resources'), dict) or not isinstance(original.get('Outputs'), dict):
        raise RuntimeError('The bound IAM support stack needs a readable original JSON template before adding roles.')
    if inventory_only and 'GitHubInspectRole' in original['Resources']:
        raise RuntimeError('Existing support stack has an inspection role without its expected output. Reconcile its binding first.')
    return {**original, 'Resources': {**original['Resources'], **proposed['Resources']},
            'Outputs': {**original['Outputs'], **proposed['Outputs']}}


def install_roles(args, stack_id, gh, meta, state, inventory_only=False):
    subject = oidc_subject(meta)
    support = binding(args, stack_id, gh.name, subject)
    provider = oidc_provider(args.account)
    roles = output_map(support)
    if inventory_only and roles.get('InspectRoleArn'):
        # The GitHub inventory run verifies the bound role in place. Older
        # support stacks may have hand-written templates and other active roles.
        template = inventory_template(state, gh.name, subject, provider)
    else:
        template = role_template(state, gh.name, subject, provider, support, inventory_only)
        path = WORK / 'iam-template.json'
        path.write_text(json.dumps(template, indent=2) + '\n')
        d.run(['aws', 'cloudformation', 'deploy', '--profile', d.PROFILE, '--region', d.REGION, '--stack-name', args.roles_stack,
               '--template-file', str(path), '--capabilities', 'CAPABILITY_IAM', '--no-fail-on-empty-changeset'])
        roles = output_map(binding(args, stack_id, gh.name, subject))
    for env, role in ENVIRONMENTS.items():
        if inventory_only and env != 'production-inspect':
            continue
        for key, value in {'AWS_ACCOUNT_ID': args.account, 'AWS_STACK_NAME': args.stack, 'AWS_STACK_ID': stack_id, 'AWS_EXPECTED_ROLE_ARN': roles[role]}.items():
            gh.variable(key, value, env)
        if env == 'production':
            gh.variable('AWS_CFN_RELEASE_ROLE_ARN', roles['CloudFormationReleaseRoleArn'], env)
    configured = ('InspectRoleArn',) if inventory_only else (*ENVIRONMENTS.values(), 'CloudFormationReleaseRoleArn')
    return {'template': template, 'roles': {key: roles[key] for key in configured}}


def dispatch(gh, mode, sha, stack_id, configuration=''):
    # The remote run title and a local intent survive an interrupted HTTP POST.
    identity = f'{gh.name}|{stack_id}|{sha}|{mode}'
    if configuration:
        identity += '|' + configuration
    key = hashlib.sha256(identity.encode()).hexdigest()[:24]
    path = WORK / (key + '.json')
    title = f'Red Clover {mode} bootstrap-{key}'
    endpoint = '/actions/workflows/ci-cd.yml'
    matches = [r for page in json.loads(gh.cmd(['gh', 'api', '--hostname', 'github.com', '--paginate', '--slurp',
               'repos/' + gh.name + endpoint + '/runs?branch=main&event=workflow_dispatch&per_page=100&head_sha=' + sha]))
               for r in page['workflow_runs'] if r['display_title'] == title]
    if len(matches) > 1:
        raise RuntimeError(f'Multiple bootstrap runs match {title}. Inspect them before recovery.')
    if matches:
        run_id = matches[0]['id']
    elif path.exists():
        saved = json.loads(path.read_text())
        if 'run' not in saved:
            raise RuntimeError(f'Dispatch result is uncertain for {title}. Reconcile the Actions history and {path} before another dispatch.')
        run_id = saved['run']
    else:
        if gh.repo('/git/ref/heads/main')['object']['sha'] != sha:
            raise RuntimeError('main advanced before dispatch. Bootstrap the reviewed main commit.')
        path.write_text(json.dumps({'title': title, 'sha': sha}))
        result = gh.repo(endpoint + '/dispatches', method='POST', body={'ref': 'main', 'inputs': {'mode': mode, 'bootstrap_id': 'bootstrap-' + key}})
        run_id = result['workflow_run_id']
        path.write_text(json.dumps({'title': title, 'sha': sha, 'run': run_id}))
    print(f'{mode}: https://github.com/{gh.name}/actions/runs/{run_id}', flush=True)
    run_path = '/actions/runs/' + str(run_id)
    previous = None
    while True:
        run = gh.repo(run_path)
        if run['head_sha'] != sha or run['head_branch'] != 'main' or run['event'] != 'workflow_dispatch' or run['display_title'] != title:
            raise RuntimeError('Unexpected workflow run identity. Inspect the printed run.')
        if run['status'] != previous:
            print(f'{mode} {run["status"]}', flush=True)
            previous = run['status']
        if previous == 'completed':
            break
        time.sleep(20)
    jobs = gh.repo(run_path + '/jobs?per_page=100')['jobs']
    if run['conclusion'] != 'success' or not jobs_complete(mode, jobs):
        raise RuntimeError(f'{mode} did not complete all required jobs successfully. Inspect run {run_id} before recovery.')


def jobs_complete(requested, jobs):
    by_name = {job['name']: job for job in jobs}
    required = {'Validate': 'success', 'Inspect production': 'skipped' if requested == 'checks-only' else 'success'}
    if requested == 'inspect':
        required.update({'Check CMS role': 'success', 'Check publishing role': 'success'})
    selected = requested
    if requested == 'auto':
        steps = by_name.get('Inspect production', {}).get('steps', [])
        decisions = [mode for mode in ('full', 'site-only', 'unchanged') if any(
            step['name'] == 'Rollout decision ' + mode and step['conclusion'] == 'success' for step in steps)]
        if len(decisions) != 1:
            return False
        selected = decisions[0]
    for job in ('Build CMS image', 'Release CMS', 'Build public site', 'Publish and verify site'):
        runs = selected == 'full' or (selected == 'site-only' and job != 'Build CMS image')
        required[job] = 'success' if runs else 'skipped'
    return all(by_name.get(name, {}).get('conclusion') == status for name, status in required.items())


def upgrade_google(state, overrides):
    """Recover only public identifiers and the secret reference from the selected deployment."""
    current = state['stack']
    retained = {p['ParameterKey'] for p in current.get('Parameters', [])}
    container = state['definition']['containerDefinitions'][0]
    env = {row['name']: row['value'] for row in container.get('environment', [])}
    injected = {row['name']: row['valueFrom'] for row in container.get('secrets', [])}
    candidates = {'RecaptchaSiteKey': env.get('RECAPTCHA_SITE_KEY'), 'RecaptchaProjectId': env.get('RECAPTCHA_PROJECT_ID'),
                  'RecaptchaMinScore': env.get('RECAPTCHA_MIN_SCORE'), 'RecaptchaApiKeySecretArn': injected.get('RECAPTCHA_API_KEY'),
                  'GoogleTagManagerId': env.get('PUBLIC_GTM_ID'), 'GoogleAnalyticsMeasurementId': env.get('PUBLIC_GA4_MEASUREMENT_ID')}
    settings = {key: state['out'].get(key) or candidate for key, candidate in candidates.items() if key not in retained}
    settings.update({key: value for key, value in overrides.items() if value is not None})
    return d.google_parameters(current, settings, require_recaptcha=True)


def release_status(state):
    try:
        return check_release_resources(state, release_contract(state['stack'])), None
    except UpgradeRequired as error:
        return None, str(error)


def configuration_key(config):
    return hashlib.sha256(json.dumps(config, sort_keys=True).encode()).hexdigest()


def bootstrap(args):
    configure(args.stack, 'us-east-1', args.profile)
    d.ENV['RED_CLOVER_STACK_NAME'] = args.stack
    gh = GitHub(args.repository, args.github_user)
    parent = GitHub(args.upstream, args.upstream_user) if args.upstream else None
    state = live_target(args)
    current = state['stack']
    stack_id = current['StackId']
    meta = gh.repo(missing=True)
    binding(args, stack_id, meta['full_name'] if meta else args.repository, oidc_subject(meta) if meta else None)
    tree = prepare_source(gh, args.apply)
    if meta and tree:
        gh.head(tree)
    overrides = {'RecaptchaSiteKey': args.recaptcha_site_key, 'RecaptchaProjectId': args.recaptcha_project_id,
                 'RecaptchaApiKeySecretArn': args.recaptcha_api_key_secret_arn, 'RecaptchaMinScore': args.recaptcha_min_score,
                 'GoogleTagManagerId': args.gtm_id, 'GoogleAnalyticsMeasurementId': args.ga4_id}
    if args.recaptcha_secret_name:
        overrides['RecaptchaApiKeySecretArn'] = secret_arn(args.recaptcha_secret_name)
    create_secret = bool(args.recaptcha_secret_name and not overrides['RecaptchaApiKeySecretArn'])
    retained = {p['ParameterKey']: p['ParameterValue'] for p in current.get('Parameters', [])}
    changed = create_secret or any(value is not None and value != retained.get(key) for key, value in overrides.items())
    release, blocker = release_status(state)
    print(f'Business repository {gh.name} ({args.visibility}), authenticated as {gh.login}.\nApplication {stack_id}\nIAM support stack {args.roles_stack}', flush=True)
    print(f"Running CMS {d.cms_url(state['out'])} on {state['out']['CmsTaskDefinitionArn']}\nImage {state['definition']['containerDefinitions'][0]['image']}", flush=True)
    print('Release readiness: ' + (blocker or 'the installed stack supports this release template.'), flush=True)
    if changed:
        print('Requested Google configuration differs from the installed parameters.', flush=True)
    if not args.apply:
        if changed and not args.upgrade_stack:
            print('Applying the requested configuration requires --upgrade-stack. Omit those options to attach the running deployment.')
        elif args.upgrade_stack and (blocker or changed):
            print('Apply would run the workstation infrastructure update and its CMS maintenance sequence.')
        elif blocker:
            print('Apply will connect GitHub and inspect the existing application with read-only access. Rollout requires the reviewed workstation update.')
        else:
            mode, _ = rollout_decision(release, source_hash(d.ROOT))
            print(f'Apply will configure and verify GitHub release roles. With the current deployment, --rollout would select {mode}.')
        return
    if changed and not args.upgrade_stack:
        raise RuntimeError('Changing installed Google settings requires --upgrade-stack. Omit configuration flags to connect the existing deployment as it is.')
    if parent:
        parent.ensure_repo(args.visibility)
        parent.head(tree)
        parent.actions(False)
        parent.seed(tree)
    meta = gh.ensure_repo(args.visibility, parent.name if parent else None)
    if not parent:
        gh.head(tree)
    binding(args, stack_id, gh.name, oidc_subject(meta))
    gh.configure_actions(meta['private'])
    sha = gh.seed(tree, parent=bool(parent))
    if (gh.repo('/actions/oidc/customization/sub', missing=True) or {}).get('use_default') is False:
        raise RuntimeError('Existing custom GitHub OIDC template needs operator review before enabling CI.')
    gh.repo('/actions/oidc/customization/sub', method='PUT', body={'use_default': True, 'use_immutable_subject': True})
    for env in ENVIRONMENTS:
        gh.environment(env)
    for name in ('ci-cd.yml', 'dependency-audit.yml'):
        gh.enable_workflow(name)
    dispatch(gh, 'checks-only', sha, stack_id)
    gh.protect(sha)
    if gh.head(tree, allow_empty=False) != sha:
        raise RuntimeError('Business main changed while the initial checks were running.')
    if args.setup_email:
        d.setup_email()
        for attempt in range(61):
            identity = d.aws('sesv2', 'get-email-identity', '--email-identity', d.DOMAIN)
            dkim = identity.get('DkimAttributes', {})
            if identity.get('VerifiedForSendingStatus') and dkim.get('SigningEnabled') and dkim.get('Status') == 'SUCCESS':
                break
            if attempt == 60:
                raise RuntimeError('SES is still verifying the domain and DKIM. Resume the same bootstrap after verification.')
            if attempt == 0:
                print('Waiting up to 30 minutes for SES domain and DKIM verification.', flush=True)
            time.sleep(30)
    # Checks or reviewer approval can take time. Pin the exact stack instance
    # and stop if the installation changed before using its settings for an update.
    fresh = live_target(args, stack_id)
    if (fresh['stack'].get('LastUpdatedTime') != current.get('LastUpdatedTime')
            or fresh['out']['CmsTaskDefinitionArn'] != state['out']['CmsTaskDefinitionArn']
            or fresh['stack'].get('Parameters') != current.get('Parameters')):
        raise RuntimeError('Application changed during GitHub setup. Review the current installation and rerun bootstrap.')
    release, blocker = release_status(fresh)
    if release is None:
        roles = install_roles(args, stack_id, gh, meta, fresh, inventory_only=True)
        key = configuration_key([roles, fresh['out']['CmsTaskDefinitionArn'], fresh['stack'].get('LastUpdatedTime')])
        dispatch(gh, 'inventory', sha, stack_id, key)
        print('Existing deployment connected. Read-only inventory passed. AUTO_DEPLOY=false.', flush=True)
        if args.rollout and not args.upgrade_stack:
            raise RuntimeError('Rollout is pending. ' + blocker + ' Resume with --upgrade-stack --apply --rollout after review.')
        if not args.upgrade_stack:
            return
    if args.upgrade_stack and (blocker or changed):
        if not fresh['out'].get('CmsMediaBucketName'):
            raise RuntimeError('The active task and stack do not identify the owned media bucket. Resolve its binding before the workstation upgrade.')
        if create_secret:
            overrides['RecaptchaApiKeySecretArn'] = secret_arn(args.recaptcha_secret_name, create=True)
        google = upgrade_google(fresh, overrides)
        d.verify_recaptcha_secret_metadata(google, args.account)
        upgrade(args, current, google, tree)
        fresh = live_target(args, stack_id)
        release = check_release_resources(fresh, release_contract(fresh['stack']))
    site_release.health(release['out'])
    roles = install_roles(args, stack_id, gh, meta, release)
    config_hash = configuration_key([roles, d.google_parameters(release['stack'], require_recaptcha=True)])
    revision = release['out']['CmsTaskDefinitionArn']
    dispatch(gh, 'inspect', sha, stack_id, configuration_key([config_hash, revision]))
    if args.rollout:
        mode, marker = rollout_decision(release, source_hash(d.ROOT))
        print(f'Installed fingerprints select {mode}. GitHub will check again under the production workflow lock.', flush=True)
        key = configuration_key([config_hash, revision, release['params']['CmsImageTag'], release['params']['CmsApplicationHash'], mode, marker])
        dispatch(gh, 'auto', sha, stack_id, key)
    print('Bootstrap complete. AUTO_DEPLOY=false.', flush=True)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--repository', required=True, type=check_name, help='Business OWNER/NAME on github.com.')
    parser.add_argument('--account', required=True, help='Expected 12-digit AWS account.')
    parser.add_argument('--stack', default='RedCloverWebsiteStack')
    parser.add_argument('--stack-id', help='Optionally pin the exact existing CloudFormation stack ARN.')
    parser.add_argument('--roles-stack', default='RedCloverGitHubRoles')
    parser.add_argument('--profile', default='saas-admin')
    parser.add_argument('--github-user', help='Select an authenticated gh login for business administration.')
    parser.add_argument('--upstream', type=check_name, help='Create/reuse this personal source repo, disable its Actions and fork it into the business.')
    parser.add_argument('--upstream-user', help='Select an authenticated gh login for personal administration.')
    parser.add_argument('--visibility', choices=('private', 'public'), default='private')
    parser.add_argument('--apply', action='store_true', help='Apply setup and watch checks and inspection. Default is a read-only plan.')
    parser.add_argument('--upgrade-stack', action='store_true', help='Authorize the one-time workstation CDK/CMS update if required.')
    parser.add_argument('--rollout', action='store_true', help='Compare deployed CMS/site fingerprints and watch the required full, site-only or unchanged rollout.')
    parser.add_argument('--setup-email', action='store_true', help='Set up the existing SES domain and missing Easy DKIM records.')
    parser.add_argument('--recaptcha-site-key')
    parser.add_argument('--recaptcha-project-id')
    keys = parser.add_mutually_exclusive_group()
    keys.add_argument('--recaptcha-api-key-secret-arn', help='Existing Secrets Manager ARN.')
    keys.add_argument('--recaptcha-secret-name', help='Reuse a secret by name, or create it using a hidden terminal prompt.')
    parser.add_argument('--recaptcha-min-score')
    parser.add_argument('--gtm-id')
    parser.add_argument('--ga4-id')
    args = parser.parse_args()
    if not re.fullmatch(r'\d{12}', args.account) or args.stack == args.roles_stack or not re.fullmatch(r'[A-Za-z][A-Za-z0-9-]{0,127}', args.roles_stack):
        parser.error('Specify a 12-digit account and separate application/roles stack names.')
    if (args.upstream and args.upstream.lower() == args.repository.lower()) or (args.upstream_user and not args.upstream):
        parser.error('Use distinct personal and business repositories with --upstream.')
    if args.rollout and not args.apply:
        parser.error('--rollout requires --apply.')
    if not args.apply:
        bootstrap(args)
        return
    WORK.mkdir(mode=0o700, exist_ok=True, parents=True)
    with (WORK / 'lock').open('w') as lock:
        fcntl.flock(lock, fcntl.LOCK_EX | fcntl.LOCK_NB)
        bootstrap(args)


if __name__ == '__main__':
    try:
        main()
    except (RuntimeError, ValueError, OSError, KeyError, subprocess.CalledProcessError) as error:
        sys.exit(f'Bootstrap stopped: {error}')

