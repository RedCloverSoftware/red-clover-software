#!/usr/bin/env node
import 'source-map-support/register';
import * as cdk from 'aws-cdk-lib';
import { RedCloverInfraStack } from '../lib/infra-stack';

const app = new cdk.App();

new RedCloverInfraStack(app, process.env.RED_CLOVER_STACK_NAME || 'RedCloverInfraStack', {
  // explicitStackTags is enabled. Resource tag aspects do not tag the stack;
  // the deployment/import guards inspect CloudFormation's stack-level Tags.
  tags: { Project: 'red-clover-astro-payload' },
  // The profile supplies the account. This stack and its SES identity live in
  // us-east-1, also required by the CloudFront certificate.
  env: { account: process.env.CDK_DEFAULT_ACCOUNT, region: 'us-east-1' },
});
