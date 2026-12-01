#!/usr/bin/env bash
set -euo pipefail
: "${ECR_REPOSITORY:?Set ECR_REPOSITORY to the CmsEcrRepositoryName stack output}"
: "${IMAGE_TAG:?Set IMAGE_TAG to a unique release tag}"
AWS_PROFILE="${AWS_PROFILE:-saas-admin}"
AWS_REGION="${AWS_REGION:-us-east-1}"
ACCOUNT_ID="$(aws sts get-caller-identity --profile "$AWS_PROFILE" --query Account --output text)"
REGISTRY="${ACCOUNT_ID}.dkr.ecr.${AWS_REGION}.amazonaws.com"
IMAGE="${REGISTRY}/${ECR_REPOSITORY}:${IMAGE_TAG}"
aws ecr get-login-password --region "$AWS_REGION" --profile "$AWS_PROFILE" | docker login --username AWS --password-stdin "$REGISTRY"
docker build --pull --platform linux/amd64 -f Dockerfile.cms -t "$IMAGE" .
docker push "$IMAGE"
printf 'Pushed CMS image: %s\n' "$IMAGE"
