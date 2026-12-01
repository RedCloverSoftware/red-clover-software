"""Fingerprints of checked-out inputs shared by the workstation and release jobs."""
import hashlib
import os
from pathlib import Path

MANIFESTS = ('package.json', 'pnpm-lock.yaml', 'pnpm-workspace.yaml', 'apps/site/package.json')
IGNORED = {'.git', '.local', 'node_modules', '.next', '.astro', 'dist', 'dist-test', 'out',
           'coverage', 'media', 'tests', '__pycache__', '.pnpm-store', 'staging-backups'}


def source_hash(root, site=False):
    files = set(MANIFESTS) | {'Dockerfile.cms', '.dockerignore'}
    directories = ['apps/cms', 'packages/content']
    if site:
        directories.append('apps/site')
        files.add('scripts/aws/site_release.py')
    for directory in directories:
        for parent, names, leaves in os.walk(root / directory):
            base = Path(parent)
            public_asset = base.is_relative_to(root / 'apps/site/public')
            if public_asset:
                names[:] = [name for name in names if name != '.git']
            else:
                names[:] = [name for name in names if name not in IGNORED or
                            (name == 'media' and base != root / 'apps/cms')]
            for name in leaves:
                if not public_asset and (name.startswith('.env') or name.endswith(('.tsbuildinfo', '.log')) or name in ('AGENTS.md', 'README.md', '.DS_Store')):
                    continue
                files.add((Path(parent) / name).relative_to(root).as_posix())
    digest = hashlib.sha256()
    for name in sorted(files):
        data = (root / name).read_bytes()
        digest.update(name.encode() + b'\0' + hashlib.sha256(data).digest())
    return digest.hexdigest()

