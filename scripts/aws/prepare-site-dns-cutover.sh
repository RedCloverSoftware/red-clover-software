#!/usr/bin/env bash
set -euo pipefail
# Compatibility entry point: full-zone backup + read-only site DNS plan.
SCRIPT_DIR="$(cd -- "$(dirname -- "${BASH_SOURCE[0]}")" && pwd)"
exec python3 "$SCRIPT_DIR/deploy.py" --profile "${AWS_PROFILE:-saas-admin}" --stack "${RED_CLOVER_STACK_NAME:-RedCloverInfraStack}" site-dns
