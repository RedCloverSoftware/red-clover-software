#!/usr/bin/env python3
"""Steady-state GitHub application release. No CDK, DNS writes, bootstrap or secrets reads."""
import argparse
import json
import os
import re
import subprocess
import sys
import time
from pathlib import Path
import site_release
from release_source import source_hash
from ci_common import application_inventory, assert_no_tasks, configure, discover, expected_revision, healthy_stack, rollout_decision, service, wait_task
import deploy as d


def note(message):
    print(message, flush=True)
    summary = os.environ.get('GITHUB_STEP_SUMMARY')
    if summary:
        with open(summary, 'a', encoding='utf-8') as handle:
            handle.write(message + '\n\n')


def update(state, tag, count, role):
    current = d.stack()
    if current['StackId'] != state['stack']['StackId'] or current['StackStatus'] not in ('CREATE_COMPLETE', 'UPDATE_COMPLETE'):
        raise RuntimeError('Stack identity/status changed; inspect before resuming.')
    before = {p['ParameterKey']: p['ParameterValue'] for p in current['Parameters']}
    if count == 0 and (before != state['params'] or current.get('LastUpdatedTime') != state['stack'].get('LastUpdatedTime')):
        raise RuntimeError('Production changed before stopping writers.')
    if count == 1 and (before.get('CmsImageTag') != tag or before.get('CmsDesiredCount') != '0' or before.get('CmsApplicationHash') != source_hash(d.ROOT)):
        raise RuntimeError('Stopped release identity changed before restart.')
    changes = {'CmsImageTag': tag, 'CmsDesiredCount': str(count), 'CmsApplicationHash': source_hash(d.ROOT)}
    parameters = [{'ParameterKey': p['ParameterKey'], **({'ParameterValue': value} if (value := changes.get(p['ParameterKey'])) is not None else {'UsePreviousValue': True})} for p in current['Parameters']]
    d.aws('cloudformation', 'update-stack', '--stack-name', current['StackId'], '--use-previous-template', '--parameters', json.dumps(parameters), '--role-arn', role, '--capabilities', 'CAPABILITY_IAM', 'CAPABILITY_NAMED_IAM', '--disable-rollback')
    # No automatic rollback across a potentially changed database schema.
    deadline = time.monotonic() + 1800
    while time.monotonic() < deadline:
        current = d.stack()
        status = current['StackStatus']
        if status == 'UPDATE_COMPLETE':
            observed = {p['ParameterKey']: p['ParameterValue'] for p in current['Parameters']}
            if all(observed.get(key) == value for key, value in changes.items()):
                return
            # A briefly stale read of the previous completed update is not success.
            time.sleep(15)
            continue
        if status not in ('CREATE_COMPLETE', 'UPDATE_IN_PROGRESS', 'UPDATE_COMPLETE_CLEANUP_IN_PROGRESS'):
            raise RuntimeError(f'CloudFormation stopped in {status}; inspect its Events before recovery.')
        time.sleep(15)
    raise RuntimeError('CloudFormation is still running after 30 minutes. Inspect before any retry.')


def maintenance(out, script, stopped=False):
    if script not in ('migrate', 'contact:check'):
        raise RuntimeError('Unsupported release task.')
    if stopped:
        assert_no_tasks(out)
    svc = service(out)
    revision = expected_revision(out, svc)
    overrides = {'containerOverrides': [{'name': 'CmsContainer', 'command': ['pnpm', '--filter', '@red-clover/cms', script], 'environment': [{'name': 'CMS_DB_STATEMENT_TIMEOUT_MS', 'value': '0'}]}]}
    result = d.aws('ecs', 'run-task', '--cluster', out['CmsClusterName'], '--launch-type', 'FARGATE', '--no-enable-execute-command', '--task-definition', revision, '--network-configuration', json.dumps(svc['networkConfiguration']), '--overrides', json.dumps(overrides), '--started-by', f"gh-{os.environ['GITHUB_RUN_ID']}-{os.environ['GITHUB_RUN_ATTEMPT']}")
    if result.get('failures') or len(result.get('tasks', [])) != 1:
        raise RuntimeError('Maintenance task failed to start; inspect ECS.')
    arn = result['tasks'][0]['taskArn']
    note(f'{script} task: `{arn}`. Application logs remain in CloudWatch, not public Actions logs.')
    task = wait_task(out, arn, revision, 1800)
    containers = [c for c in task.get('containers', []) if c['name'] == 'CmsContainer']
    if len(containers) != 1 or containers[0].get('exitCode') != 0:
        raise RuntimeError(f'{script} failed on {arn}. Inspect ECS/CloudWatch before recovery.')


def snapshot(state):
    name = f"rc-gh-{os.environ['GITHUB_RUN_ID']}-{os.environ['GITHUB_RUN_ATTEMPT']}"
    d.aws('rds', 'create-db-snapshot', '--db-instance-identifier', state['database'], '--db-snapshot-identifier', name)
    note(f'Pre-migration snapshot: `{name}`. Retained until you explicitly remove it; snapshots incur storage charges.')
    d.aws('rds', 'wait', 'db-snapshot-available', '--db-snapshot-identifier', name)


def emit(key, value):
    if '\n' in value or '\r' in value:
        raise RuntimeError('Unexpected multiline release output.')
    with open(os.environ['GITHUB_OUTPUT'], 'a', encoding='utf-8') as handle:
        handle.write(f'{key}={value}\n')


def select_mode(requested, state):
    if requested == 'auto':
        return rollout_decision(state, source_hash(d.ROOT))[0]
    if requested == 'site-only' and state['params']['CmsApplicationHash'] != source_hash(d.ROOT):
        raise RuntimeError('CMS/shared source has changed since the deployed image. Run a full release.')
    return requested


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--phase', choices=('inspect', 'identity', 'cms', 'publish'), required=True)
    parser.add_argument('--mode', choices=('auto', 'inventory', 'inspect', 'full', 'site-only'), required=True)
    parser.add_argument('--dist', type=Path)
    args = parser.parse_args()
    if os.environ.get('GITHUB_ACTIONS') != 'true' or os.environ.get('GITHUB_EVENT_NAME') not in ('push', 'workflow_dispatch') or os.environ.get('GITHUB_REF') != 'refs/heads/main':
        raise RuntimeError('Production release requires a business main push/manual GitHub run.')
    repository = os.environ.get('CICD_REPOSITORY', '')
    if not repository or repository != os.environ.get('GITHUB_REPOSITORY'):
        raise RuntimeError('This is not the configured business repository.')
    sha = os.environ.get('GITHUB_SHA', '')
    run_id, attempt = os.environ.get('GITHUB_RUN_ID', ''), os.environ.get('GITHUB_RUN_ATTEMPT', '')
    if not re.fullmatch(r'[a-f0-9]{40}', sha) or not run_id.isdigit() or not attempt.isdigit():
        raise RuntimeError('Invalid GitHub release identity.')
    configure(os.environ['AWS_STACK_NAME'], os.environ['AWS_REGION'])
    identity = d.aws('sts', 'get-caller-identity')
    account = os.environ['AWS_ACCOUNT_ID']
    expected = os.environ['AWS_EXPECTED_ROLE_ARN']
    role_name = expected.rsplit('/', 1)[-1]
    session = f'gh-{run_id}-{attempt}'
    if (identity['Account'] != account or not re.fullmatch(r'arn:aws:iam::' + account + r':role/[A-Za-z0-9+=,.@_/-]+', expected)
            or identity.get('Arn') != f'arn:aws:sts::{account}:assumed-role/{role_name}/{session}'):
        raise RuntimeError('AWS caller differs from the configured account, role or run session.')
    if args.mode == 'inventory':
        if args.phase != 'inspect':
            raise RuntimeError('Inventory is available only in the inspection phase.')
        state = application_inventory(healthy_stack(), account, os.environ['AWS_STACK_NAME'], os.environ['AWS_STACK_ID'])
        note(f"Verified {state['stack']['StackId']} serving {d.cms_url(state['out'])} with task {state['out']['CmsTaskDefinitionArn']}.")
        emit('mode', 'inventory')
        return
    state = discover()
    if state['stack']['StackId'] != os.environ['AWS_STACK_ID'] or state['account'] != account:
        raise RuntimeError('Selected AWS stack identity differs from the bootstrap binding.')
    out = state['out']
    if args.phase == 'identity':
        if args.mode != 'inspect':
            raise RuntimeError('Credential checks require inspect mode.')
        note(f"Verified {identity['Arn']} can read {state['stack']['StackId']}.")
        return
    if args.phase == 'inspect':
        key = state['params'].get('BootstrapVersion', '')
        if not re.fullmatch(r'/cdk-bootstrap/[A-Za-z0-9_-]+/version', key):
            raise RuntimeError('Invalid installed CDK bootstrap parameter.')
        result = d.aws('ssm', 'get-parameters', '--names', key)
        if len(result.get('Parameters', [])) != 1 or result['Parameters'][0].get('Name') != key or not result['Parameters'][0]['Value'].isdigit():
            raise RuntimeError('The installed CDK bootstrap version could not be verified.')
        site_release.health(out)
        mode = select_mode(args.mode, state)
        note(f"Inspected {state['stack']['StackId']} on image {state['params']['CmsImageTag']}. Requested {args.mode}, selected {mode}.")
        emit('mode', mode)
        emit('previous_tag', state['params']['CmsImageTag'])
        return
    if args.mode not in ('full', 'site-only'):
        raise RuntimeError('Release must use the inspected execution mode.')
    if args.phase == 'publish':
        if args.dist is None or state['params']['CmsImageTag'] != os.environ['EXPECTED_CMS_TAG']:
            raise RuntimeError('CMS tag changed since the site build.')
        select_mode('site-only', state)
        if json.loads(os.environ['EXPECTED_PUBLIC_CONFIG']) != site_release.public_config(out):
            raise RuntimeError('Public stack configuration changed during the site build.')
        site_release.health(out)
        site_release.upload(out, args.dist, 'https://' + d.DOMAIN)
        note(f'Published and verified https://{d.DOMAIN}/ at {sha}.')
        return
    if state['params']['CmsImageTag'] != os.environ['EXPECTED_CMS_TAG']:
        raise RuntimeError('Production image changed after inspection.')
    role = os.environ['AWS_CFN_RELEASE_ROLE_ARN']
    if not re.fullmatch(r'arn:aws:iam::' + account + r':role/[A-Za-z0-9+=,.@_/-]+', role):
        raise RuntimeError('Invalid CloudFormation release role ARN.')
    select_mode(args.mode, state)
    tag = state['params']['CmsImageTag']
    if args.mode == 'full':
        tag = f'gh-{sha}-{run_id}-{attempt}'
        image = f"{state['registry']}/{out['CmsEcrRepositoryName']}:{tag}"
        if d.aws('ecr', 'describe-images', '--repository-name', out['CmsEcrRepositoryName'], '--image-ids', f'imageTag={tag}', missing='ImageNotFoundException') is not None:
            raise RuntimeError('Release tag already exists. Rerun as a new attempt, never overwrite it.')
        # This image was built in the preceding credential-free step.
        d.run(['docker', 'tag', 'red-clover-cms:ci', image])
        password = d.run(['aws', 'ecr', 'get-login-password', '--region', d.REGION], capture=True).stdout
        subprocess.run(['docker', 'login', '--username', 'AWS', '--password-stdin', state['registry']], input=password, text=True, check=True, env=d.ENV, stdout=subprocess.DEVNULL)
        try:
            d.run(['docker', 'push', image])
        finally:
            d.run(['docker', 'logout', state['registry']])
        digest = d.aws('ecr', 'describe-images', '--repository-name', out['CmsEcrRepositoryName'], '--image-ids', f'imageTag={tag}')['imageDetails'][0]['imageDigest']
        note(f'New immutable image: `{tag}`; digest `{digest}`.')
        # Recheck after image upload: catch workstation/other deployment activity.
        refreshed = discover()
        if refreshed['params'] != state['params'] or refreshed['stack'].get('LastUpdatedTime') != state['stack'].get('LastUpdatedTime'):
            raise RuntimeError('Production changed during preparation; no service stop attempted.')
        maintenance(out, 'contact:check')
        note('Stopping CMS/contact writers and selecting the new task revision through the existing CloudFormation template.')
        update(state, tag, 0, role)
        out = d.outputs()
        assert_no_tasks(out)
        snapshot(state)
        maintenance(out, 'migrate', stopped=True)
        maintenance(out, 'contact:check', stopped=True)
        note('Migrations and contact configuration checks passed; starting one CMS task.')
        update(state, tag, 1, role)
        out = d.outputs()
        svc = service(out)
        if svc['taskDefinition'] != out['CmsTaskDefinitionArn'] or (svc['desiredCount'], svc['runningCount'], svc['pendingCount']) != (1, 1, 0):
            raise RuntimeError('CMS did not stabilize on the expected revision.')
    else:
        maintenance(out, 'contact:check')
    site_release.health(out)
    emit('public', json.dumps(site_release.public_config(out), separators=(',', ':')))
    emit('tag', tag)


if __name__ == '__main__':
    try:
        main()
    except (RuntimeError, OSError, KeyError, ValueError, subprocess.CalledProcessError) as error:
        note(f'Release stopped: {error}. Read docs/GITHUB-ACTIONS.md recovery guidance before retrying. No automatic database/image rollback was attempted.')
        sys.exit(1)
