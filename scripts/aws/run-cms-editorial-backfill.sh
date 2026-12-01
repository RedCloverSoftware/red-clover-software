#!/usr/bin/env bash
# Apply the one-time additive editorial backfill inside the deployed CMS task.
# Use only after the reviewed schema migration has completed.
set -euo pipefail
: "${ECS_CLUSTER:?Set ECS_CLUSTER to the CmsClusterName stack output}"
: "${ECS_SERVICE:?Set ECS_SERVICE to the CmsServiceName stack output}"
AWS_PROFILE="${AWS_PROFILE:-saas-admin}"
AWS_REGION="${AWS_REGION:-us-east-1}"
TASK_DEFINITION="$(aws ecs describe-services --cluster "$ECS_CLUSTER" --services "$ECS_SERVICE" --query 'services[0].taskDefinition' --output text --region "$AWS_REGION" --profile "$AWS_PROFILE")"
NETWORK="$(aws ecs describe-services --cluster "$ECS_CLUSTER" --services "$ECS_SERVICE" --query 'services[0].networkConfiguration' --output json --region "$AWS_REGION" --profile "$AWS_PROFILE")"
if [ "$TASK_DEFINITION" = None ] || [ "$NETWORK" = null ]; then echo 'CMS service or network configuration missing'; exit 1; fi
TASK_ARN="$(aws ecs run-task --cluster "$ECS_CLUSTER" --launch-type FARGATE --task-definition "$TASK_DEFINITION" --network-configuration "$NETWORK" --overrides '{"containerOverrides":[{"name":"CmsContainer","command":["pnpm","--filter","@red-clover/cms","backfill:editorial"],"environment":[{"name":"CMS_DB_STATEMENT_TIMEOUT_MS","value":"0"},{"name":"CMS_BACKFILL_APPLY","value":"1"}]}]}' --query 'tasks[0].taskArn' --output text --region "$AWS_REGION" --profile "$AWS_PROFILE")"
if [ "$TASK_ARN" = None ] || [ -z "$TASK_ARN" ]; then echo 'CMS editorial backfill task did not start'; exit 1; fi
aws ecs wait tasks-stopped --cluster "$ECS_CLUSTER" --tasks "$TASK_ARN" --region "$AWS_REGION" --profile "$AWS_PROFILE"
EXIT_CODE="$(aws ecs describe-tasks --cluster "$ECS_CLUSTER" --tasks "$TASK_ARN" --query 'tasks[0].containers[0].exitCode' --output text --region "$AWS_REGION" --profile "$AWS_PROFILE")"
if [ "$EXIT_CODE" != 0 ]; then echo "CMS editorial backfill task failed: $TASK_ARN (exit $EXIT_CODE). Inspect its CloudWatch log stream."; exit 1; fi
echo 'Additive Payload editorial backfill completed successfully.'
