#!/usr/bin/env python3
"""Read existing AWS metadata and write the scoped CI support template. No AWS mutations."""
import argparse
import json
import re
import sys
from pathlib import Path
from ci_common import configure, discover
import deploy as d


from github_iam import make_template


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--profile', default='saas-admin')
    parser.add_argument('--stack', required=True)
    parser.add_argument('--repository', required=True, help='Exact BUSINESS_OWNER/REPOSITORY, never the personal upstream.')
    parser.add_argument('--owner-id', required=True, help='Numeric business owner ID from gh api repos/OWNER/REPO.')
    parser.add_argument('--repository-id', required=True, help='Numeric business fork ID, not its personal parent ID.')
    parser.add_argument('--legacy-subject', action='store_true', help='Only for a pre-July-2026 repository confirmed to use the legacy OIDC subject.')
    parser.add_argument('--region', default='us-east-1')
    parser.add_argument('--output', default='.local/github-iam/template.json')
    args = parser.parse_args()
    if not re.fullmatch(r'[A-Za-z0-9][A-Za-z0-9-]*/[A-Za-z0-9_.-]+', args.repository):
        raise RuntimeError('Use the exact business owner/repository.')
    if not re.fullmatch(r'[1-9][0-9]*', args.owner_id) or not re.fullmatch(r'[1-9][0-9]*', args.repository_id):
        raise RuntimeError('Owner and repository IDs must be positive integers.')
    owner, name = args.repository.split('/')
    subject = f'repo:{owner}@{args.owner_id}/{name}@{args.repository_id}:environment:production'
    if args.legacy_subject:
        subject = f'repo:{args.repository}:environment:production'
    configure(args.stack, args.region, args.profile)
    state = discover()
    account = state['account']
    provider = f'arn:aws:iam::{account}:oidc-provider/token.actions.githubusercontent.com'
    oidc = d.aws('iam', 'get-open-id-connect-provider', '--open-id-connect-provider-arn', provider)
    if oidc.get('Url', '').removeprefix('https://') != 'token.actions.githubusercontent.com' or 'sts.amazonaws.com' not in oidc.get('ClientIDList', []):
        raise RuntimeError('Configure the GitHub OIDC provider with audience sts.amazonaws.com first.')
    template = make_template(state, args.repository, subject, provider, args.region)
    destination = Path(args.output)
    destination.parent.mkdir(parents=True, exist_ok=True, mode=0o700)
    destination.write_text(json.dumps(template, indent=2) + '\n', encoding='utf-8')
    print(f'Wrote {destination} for {args.repository} and {state["stack"]["StackId"]}.')


if __name__ == '__main__':
    try:
        main()
    except (RuntimeError, OSError, KeyError, ValueError) as error:
        print(f'IAM plan stopped: {error}', file=sys.stderr)
        sys.exit(1)
