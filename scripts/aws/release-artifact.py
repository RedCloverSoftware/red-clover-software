#!/usr/bin/env python3
"""Package a static site or verify an artifact retrieved by immutable Actions ID."""
import argparse
import hashlib
import json
import os
from pathlib import Path, PurePosixPath
import re
import shutil
import tarfile

import deploy as d
import site_release


def digest(path):
    checksum = hashlib.sha256()
    with path.open('rb') as source:
        for chunk in iter(lambda: source.read(1024 * 1024), b''):
            checksum.update(chunk)
    return checksum.hexdigest()


def unpack(archive, destination):
    destination.mkdir(exist_ok=False)
    with tarfile.open(archive, mode='r:gz') as tar:
        for member in tar:
            path = PurePosixPath(member.name)
            if path.is_absolute() or '..' in path.parts or not member.isfile() or not path.parts:
                raise ValueError('Unexpected entry in the static release artifact.')
            target = destination / path
            target.parent.mkdir(parents=True, exist_ok=True)
            with tar.extractfile(member) as source, target.open('xb') as output:
                shutil.copyfileobj(source, output)


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('operation', choices=('build-site', 'verify'))
    parser.add_argument('archive', type=Path)
    parser.add_argument('--sha256')
    parser.add_argument('--unpack', type=Path)
    args = parser.parse_args()
    if args.operation == 'build-site':
        site_release.build(json.loads(os.environ['PUBLIC_BUILD_CONFIG']))
        dist = d.ROOT / 'apps/site/dist'
        with tarfile.open(args.archive, 'x:gz') as tar:
            for file in sorted(dist.rglob('*')):
                if file.is_file():
                    tar.add(file, arcname=file.relative_to(dist).as_posix(), recursive=False)
    else:
        if not re.fullmatch('[a-f0-9]{64}', args.sha256 or '') or digest(args.archive) != args.sha256:
            raise SystemExit('Release artifact SHA-256 mismatch.')
        if args.unpack:
            unpack(args.archive, args.unpack)


if __name__ == '__main__':
    main()

