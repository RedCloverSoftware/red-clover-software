#!/usr/bin/env bash
set -euo pipefail
: "${SITE_BUCKET:?Set SITE_BUCKET to the SiteBucketName stack output}"
: "${CF_DISTRIBUTION_ID:?Set CF_DISTRIBUTION_ID to the SiteDistributionId stack output}"
exec python3 "$(dirname "$0")/site_release.py"

