"""Configure a GitHub.com business repository for its first Red Clover deployment."""
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import subprocess
import tempfile
import time

import deploy as d

API_VERSION = '2026-03-10'
INVENTORY = 'scripts/aws/bootstrap-source.json'
ENVIRONMENTS = {'production-inspect': 'InspectRoleArn', 'production': 'DeployRoleArn', 'production-publish': 'PublishRoleArn'}


def check_name(value):
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9-]*/[A-Za-z0-9_.-]+', value) or value.split('/')[1] in ('.', '..'):
        raise ValueError('Specify a GitHub OWNER/REPOSITORY.')
    return value


class GitHub:
    def __init__(self, name, login=None):
        self.name = check_name(name)
        self.env = {**os.environ, 'GH_HOST': 'github.com', 'GH_PROMPT_DISABLED': '1', 'GIT_TERMINAL_PROMPT': '0'}
        if login:
            token = subprocess.run(['gh', 'auth', 'token', '--hostname', 'github.com', '--user', login],
                                   check=True, text=True, capture_output=True).stdout.strip()
            self.env['GH_TOKEN'] = token
        self.login = self.api('user')['login']
        if login and self.login.lower() != login.lower():
            raise RuntimeError('GitHub authenticated login differs from the selected login.')

    def cmd(self, argv, *, data=None, missing=False):
        result = subprocess.run(argv, cwd=d.ROOT, env=self.env, input=data, text=True, capture_output=True)
        if result.returncode:
            if missing and '(HTTP 404)' in result.stderr:
                return None
            raise RuntimeError(result.stderr.strip() or f'{argv[0]} failed.')
        return result.stdout.strip()

    def api(self, path, method='GET', body=None, missing=False):
        cmd = ['gh', 'api', '--hostname', 'github.com', '-H', 'X-GitHub-Api-Version: ' + API_VERSION, '--method', method, path]
        if body is not None:
            cmd.extend(['--input', '-'])
        result = self.cmd(cmd, data=json.dumps(body) if body is not None else None, missing=missing)
        return None if result is None else json.loads(result) if result else {}

    def repo(self, suffix='', **kwargs):
        return self.api('repos/' + self.name + suffix, **kwargs)

    def git(self, *args):
        return self.cmd(['git', '-c', 'credential.helper=', '-c', 'credential.https://github.com.helper=!gh auth git-credential', *args])

    def ensure_repo(self, visibility, parent=None):
        existing = self.repo(missing=True)
        if not existing:
            if parent:
                owner, name = self.name.split('/')
                body = {'name': name, 'default_branch_only': True}
                if owner.lower() != self.login.lower():
                    body['organization'] = owner
                self.api('repos/' + parent + '/forks', 'POST', body)
            else:
                self.cmd(['gh', 'repo', 'create', self.name, '--' + visibility])
            for _ in range(30):
                existing = self.repo(missing=True)
                if existing:
                    break
                time.sleep(2)
        if not existing or not existing['permissions']['admin'] or existing['full_name'].lower() != self.name.lower():
            raise RuntimeError(f'Administrator access to {self.name} is required.')
        self.name = existing['full_name']
        if existing['visibility'] != visibility or existing['archived']:
            raise RuntimeError(f'{self.name} is archived or its visibility differs from --visibility.')
        actual_parent = existing.get('parent', {}).get('full_name', '').lower()
        if actual_parent != (parent or '').lower():
            raise RuntimeError(f'{self.name} has a different fork parent. Check --upstream.')
        return existing

    def head(self, tree, allow_empty=True):
        remote = 'https://github.com/' + self.name + '.git'
        refs = self.git('ls-remote', '--refs', remote)
        if not refs and allow_empty:
            return None
        mains = [line.split()[0] for line in refs.splitlines() if line.endswith('\trefs/heads/main')]
        if len(mains) != 1 or self.repo('/git/commits/' + mains[0])['tree']['sha'] != tree:
            raise RuntimeError(f'{self.name}/main differs from the reviewed source. Merge that source through its normal PR first.')
        return mains[0]

    def seed(self, tree, parent=False):
        if parent:
            for _ in range(30):
                if self.git('ls-remote', '--heads', 'https://github.com/' + self.name + '.git', 'main'):
                    break
                time.sleep(2)
        sha = self.head(tree, allow_empty=not parent)
        if not sha:
            self.git('push', 'https://github.com/' + self.name + '.git', 'HEAD:refs/heads/main')
            sha = self.head(tree, allow_empty=False)
        if self.repo()['default_branch'] != 'main':
            self.repo(method='PATCH', body={'default_branch': 'main'})
        return sha

    def variable(self, key, value, environment=None):
        cmd = ['gh', 'variable', 'set', key, '--repo', self.name, '--body', value]
        if environment:
            cmd += ['--env', environment]
        self.cmd(cmd)

    def actions(self, enabled):
        settings = self.repo('/actions/permissions')
        if settings['enabled'] != enabled:
            body = {'enabled': enabled}
            if enabled and settings.get('allowed_actions'):
                body['allowed_actions'] = settings['allowed_actions']
            self.repo('/actions/permissions', method='PUT', body=body)

    def configure_actions(self, private):
        self.actions(True)
        self.repo('/actions/permissions/workflow', method='PUT', body={'default_workflow_permissions': 'read', 'can_approve_pull_request_reviews': False})
        if private:
            current = self.repo('/actions/permissions/fork-pr-workflows-private-repos')
            forks_enabled = current['run_workflows_from_fork_pull_requests']
            desired = {'run_workflows_from_fork_pull_requests': forks_enabled, 'send_write_tokens_to_workflows': False,
                       'send_secrets_and_variables': False, 'require_approval_for_fork_pr_workflows': forks_enabled}
            if any(current.get(key) != value for key, value in desired.items()):
                self.repo('/actions/permissions/fork-pr-workflows-private-repos', method='PUT', body=desired)
        else:
            self.repo('/actions/permissions/fork-pr-contributor-approval', method='PUT', body={'approval_policy': 'all_external_contributors'})
        self.variable('AUTO_DEPLOY', 'false')
        self.variable('CICD_REPOSITORY', self.name)
        self.variable('CICD_ENABLED', 'true')

    def environment(self, name):
        endpoint = '/environments/' + name
        existing = self.repo(endpoint, missing=True)
        desired = {'protected_branches': False, 'custom_branch_policies': True}
        if not existing:
            self.repo(endpoint, method='PUT', body={'deployment_branch_policy': desired})
        elif existing.get('deployment_branch_policy') != desired:
            raise RuntimeError(f'Restrict existing environment {name} to selected branch main before resuming. Its protection rules were preserved.')
        policy = self.repo(endpoint + '/deployment-branch-policies?per_page=100')
        patterns = policy['branch_policies']
        if not patterns and policy['total_count'] == 0:
            self.repo(endpoint + '/deployment-branch-policies', method='POST', body={'name': 'main', 'type': 'branch'})
        elif policy['total_count'] != 1 or [(p['name'], p['type']) for p in patterns] != [('main', 'branch')]:
            raise RuntimeError(f'Environment {name} must allow only branch main. Inspect its deployment branch/tag rules.')

    def enable_workflow(self, name):
        endpoint = '/actions/workflows/' + name
        for _ in range(30):
            workflow = self.repo(endpoint, missing=True)
            if workflow:
                if workflow['state'] != 'active':
                    self.repo(endpoint + '/enable', method='PUT')
                return
            time.sleep(2)
        raise RuntimeError(f'GitHub has not registered {name} on main. Resume bootstrap after it appears.')

    def protect(self, sha):
        endpoint = '/rulesets'
        name = 'Red Clover production main'
        results = json.loads(self.cmd(['gh','api','--hostname','github.com','--paginate','--slurp','repos/' + self.name + endpoint + '?includes_parents=false&per_page=100']))
        existing = next((item for page in results for item in page if item['name'] == name), None)
        checks = self.repo('/commits/' + sha + '/check-runs?check_name=Validate&per_page=100')['check_runs']
        apps = {c['app']['id'] for c in checks if c['name'] == 'Validate' and c['head_sha'] == sha
                and c.get('conclusion') == 'success' and c['app']['slug'] == 'github-actions' and c['app']['owner']['login'] == 'github'}
        if len(apps) != 1:
            raise RuntimeError('The successful Validate check must come from GitHub Actions on the reviewed commit.')
        app = apps.pop()
        desired = {'name': name, 'target': 'branch', 'enforcement': 'active',
                   'conditions': {'ref_name': {'include': ['refs/heads/main'], 'exclude': []}},
                   'rules': [{'type': 'deletion'}, {'type': 'non_fast_forward'},
                             {'type': 'pull_request', 'parameters': {'required_approving_review_count': 0, 'dismiss_stale_reviews_on_push': True,
                              'require_code_owner_review': False, 'require_last_push_approval': False, 'required_review_thread_resolution': True}},
                             {'type': 'required_status_checks', 'parameters': {'strict_required_status_checks_policy': True,
                              'required_status_checks': [{'context': 'Validate', 'integration_id': app}]}}]}
        if not existing:
            self.repo(endpoint, method='POST', body=desired)
        else:
            rules = self.repo(endpoint + '/' + str(existing['id']))
            by_type = {rule['type']: rule.get('parameters', {}) for rule in rules['rules']}
            checks = by_type.get('required_status_checks', {})
            if (rules['enforcement'] != 'active' or rules.get('bypass_actors') or rules['conditions'] != desired['conditions']
                    or not {'deletion', 'non_fast_forward', 'pull_request'}.issubset(by_type)
                    or not checks.get('strict_required_status_checks_policy')
                    or {'context': 'Validate', 'integration_id': app} not in checks.get('required_status_checks', [])):
                raise RuntimeError('Existing Red Clover main ruleset differs from the required deployment protections. Review it before resuming.')


def inventory():
    records = json.loads((d.ROOT / INVENTORY).read_text())
    if not records or 'pnpm-lock.yaml' not in records or '.github/workflows/ci-cd.yml' not in records:
        raise RuntimeError('Missing source snapshot inventory.')
    for name, record in records.items():
        path = PurePosixPath(name)
        file = d.ROOT / path
        if (path.is_absolute() or '..' in path.parts or any(part.lower() == '.git' for part in path.parts)
                or not file.is_file() or file.resolve() != file or hashlib.sha256(file.read_bytes()).hexdigest() != record['sha256']):
            raise RuntimeError(f'Source snapshot differs at {name}. Use the delivered ZIP or a clean committed checkout.')
    return records


def prepare_source(gh, apply):
    if (d.ROOT / '.git').exists():
        if Path(gh.git('rev-parse', '--show-toplevel')).resolve() != d.ROOT or gh.git('branch', '--show-current') != 'main' or gh.git('status', '--porcelain'):
            raise RuntimeError('Use a clean, committed Red Clover main checkout before bootstrap.')
        gh.git('ls-files', '--error-unmatch', '--', 'scripts/aws/bootstrap.py', '.github/workflows/ci-cd.yml', 'pnpm-lock.yaml')
        return gh.git('rev-parse', 'HEAD^{tree}')
    records = inventory()
    if not apply:
        return None
    local = d.ROOT / '.local'
    local.mkdir(mode=0o700, exist_ok=True)
    # Install the Git database only after the complete first commit exists.
    # A stopped import can start again without inheriting a partial index.
    with tempfile.TemporaryDirectory(dir=local, prefix='initial-git-') as directory:
        gh.git('init', '--initial-branch=main', directory)
        metadata = Path(directory) / '.git'

        def index_git(*args):
            return gh.git('--git-dir', str(metadata), '--work-tree', str(d.ROOT), *args)

        names = [*sorted(records), INVENTORY]
        for index in range(0, len(names), 100):
            index_git('-c', 'core.autocrlf=false', 'add', '-f', '--', *names[index:index + 100])
        for flag in (False, True):
            names = [name for name, item in records.items() if item['executable'] == flag]
            for name in names:
                path = d.ROOT / name
                mode = path.stat().st_mode
                path.chmod(mode | 0o100 if flag else mode & ~0o111)
            if not flag:
                names.append(INVENTORY)
            for index in range(0, len(names), 100):
                index_git('update-index', '--chmod=' + ('+x' if flag else '-x'), '--', *names[index:index + 100])
        index_git('-c', 'core.hooksPath=/dev/null', '-c', 'commit.gpgsign=false', '-c', 'user.name=' + gh.login,
                  '-c', 'user.email=' + gh.login + '@users.noreply.github.com', 'commit', '-m', 'Import reviewed Red Clover source')
        metadata.rename(d.ROOT / '.git')
    return gh.git('rev-parse', 'HEAD^{tree}')
