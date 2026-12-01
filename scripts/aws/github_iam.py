"""Construct the Red Clover release policies from verified resource identities."""
import re


def policy(statements):
    return {'Version': '2012-10-17', 'Statement': statements}


def allow(actions, resources, condition=None):
    item = {'Effect': 'Allow', 'Action': actions, 'Resource': resources}
    if condition:
        item['Condition'] = condition
    return item


def github_role(provider, subject, grants):
    trust = {'Effect': 'Allow', 'Principal': {'Federated': provider}, 'Action': 'sts:AssumeRoleWithWebIdentity',
             'Condition': {'StringEquals': {'token.actions.githubusercontent.com:aud': 'sts.amazonaws.com',
                                            'token.actions.githubusercontent.com:sub': subject}}}
    return {'Type': 'AWS::IAM::Role', 'Properties': {
        'MaxSessionDuration': 10800, 'AssumeRolePolicyDocument': policy([trust]),
        'Policies': [{'PolicyName': 'ExistingApplicationOnly', 'PolicyDocument': policy(grants)}],
    }}


def inventory_reads(state):
    distribution = f"arn:aws:cloudfront::{state['account']}:distribution/{state['out']['SiteDistributionId']}"
    return [allow(['cloudformation:DescribeStacks', 'cloudformation:ListStackResources'], state['stack']['StackId']),
            allow('ecs:DescribeServices', state['service']['serviceArn']),
            allow('ecs:DescribeTaskDefinition', '*'), allow('cloudfront:GetDistribution', distribution)]


def inventory_template(state, repository, subject, provider):
    return {
        'AWSTemplateFormatVersion': '2010-09-09',
        'Description': f'Application release roles for {repository}. Generated from existing resources.',
        'Resources': {'GitHubInspectRole': github_role(provider, subject + '-inspect', inventory_reads(state))},
        'Outputs': {'InspectRoleArn': {'Value': {'Fn::GetAtt': ['GitHubInspectRole', 'Arn']}},
                    'BusinessRepository': {'Value': repository}, 'OidcSubject': {'Value': subject},
                    'ApplicationStackId': {'Value': state['stack']['StackId']}},
    }


def make_template(state, repository, subject, provider, region):
    account, out, definition = state['account'], state['out'], state['definition']
    key = state['params'].get('BootstrapVersion', '')
    if not re.fullmatch(r'/cdk-bootstrap/[A-Za-z0-9_-]+/version', key):
        raise RuntimeError('Expected the installed CDK BootstrapVersion SSM parameter path.')
    version = f'arn:aws:ssm:{region}:{account}:parameter{key}'
    ecs = f'arn:aws:ecs:{region}:{account}'
    family = f"{ecs}:task-definition/{definition['family']}:*"
    tasks = f"{ecs}:task/{out['CmsClusterName']}/*"
    roles = [definition['executionRoleArn'], definition['taskRoleArn']]
    pass_tasks = allow('iam:PassRole', roles, {'StringEquals': {'iam:PassedToService': 'ecs-tasks.amazonaws.com'}})
    # This role cannot change IAM, networking, RDS, DNS, S3 policy, or Cognito.
    # CloudFormation remains the sole owner of the service/task definition.
    cfn_permissions = [
        allow(['ecs:RegisterTaskDefinition', 'ecs:TagResource', 'ecs:UntagResource', 'ecs:ListTagsForResource'], family),
        allow('ecs:DescribeTaskDefinition', '*'),  # AWS does not resource-scope this read.
        allow(['ecs:DescribeServices', 'ecs:UpdateService', 'ecs:ListTagsForResource', 'ecs:TagResource', 'ecs:UntagResource'], state['service']['serviceArn']),
        allow('ecs:DescribeClusters', state['service']['clusterArn']),
        pass_tasks,
        allow('ssm:GetParameters', version),
    ]
    cfn_role = {'Fn::GetAtt': ['CloudFormationReleaseRole', 'Arn']}
    bucket = f"arn:aws:s3:::{out['SiteBucketName']}"
    ecr = f"arn:aws:ecr:{region}:{account}:repository/{out['CmsEcrRepositoryName']}"
    distribution = f"arn:aws:cloudfront::{account}:distribution/{out['SiteDistributionId']}"
    database = f"arn:aws:rds:{region}:{account}:db:{state['database']}"
    reads = inventory_reads(state) + [allow('rds:DescribeDBInstances', database), allow('ecr:DescribeRepositories', ecr),
                                      allow('s3:GetBucketVersioning', f"arn:aws:s3:::{out['CmsMediaBucketName']}")]
    # Missing S3 markers return 404 only when the inspector also has ListBucket.
    inspect_permissions = reads + [allow('s3:ListBucket', bucket), allow('s3:GetObject', bucket + '/.red-clover/site-release'),
                                   allow('ssm:GetParameters', version)]
    publish_permissions = reads + [
        allow(['s3:ListBucket', 's3:GetBucketLocation'], bucket),
        allow(['s3:GetObject', 's3:PutObject', 's3:DeleteObject', 's3:AbortMultipartUpload'], bucket + '/*'),
        allow(['cloudfront:CreateInvalidation', 'cloudfront:GetInvalidation'], distribution),
    ]
    deploy_permissions = reads + [
        allow('cloudformation:UpdateStack', state['stack']['StackId'], {'StringEquals': {'cloudformation:RoleARN': cfn_role}}),
        allow('iam:PassRole', cfn_role, {'StringEquals': {'iam:PassedToService': 'cloudformation.amazonaws.com'}}),
        allow('ssm:GetParameters', version),
        allow('ecr:GetAuthorizationToken', '*'),
        allow(['ecr:DescribeImages', 'ecr:BatchCheckLayerAvailability', 'ecr:InitiateLayerUpload', 'ecr:UploadLayerPart', 'ecr:CompleteLayerUpload', 'ecr:PutImage', 'ecr:BatchGetImage', 'ecr:GetDownloadUrlForLayer'], ecr),
        allow('ecs:ListTasks', '*', {'ArnEquals': {'ecs:cluster': state['service']['clusterArn']}}),
        allow('ecs:DescribeTasks', tasks),
        allow('ecs:RunTask', family, {'ArnEquals': {'ecs:cluster': state['service']['clusterArn']}, 'Bool': {'ecs:enable-execute-command': 'false'}}),
        pass_tasks,
        allow('rds:CreateDBSnapshot', [database, f'arn:aws:rds:{region}:{account}:snapshot:rc-gh-*']),
        allow('rds:AddTagsToResource', f'arn:aws:rds:{region}:{account}:snapshot:rc-gh-*'),
        allow('rds:DescribeDBSnapshots', '*'),
    ]
    template = inventory_template(state, repository, subject, provider)
    template['Resources']['CloudFormationReleaseRole'] = {'Type': 'AWS::IAM::Role', 'Properties': {
        'AssumeRolePolicyDocument': policy([{'Effect': 'Allow', 'Principal': {'Service': 'cloudformation.amazonaws.com'}, 'Action': 'sts:AssumeRole'}]),
        'Policies': [{'PolicyName': 'ExistingCmsServiceOnly', 'PolicyDocument': policy(cfn_permissions)}],
    }}
    template['Outputs']['CloudFormationReleaseRoleArn'] = {'Value': cfn_role}
    for role, binding, grants, output in (
        ('GitHubDeployRole', subject, deploy_permissions, 'DeployRoleArn'),
        ('GitHubInspectRole', subject + '-inspect', inspect_permissions, 'InspectRoleArn'),
        ('GitHubPublishRole', subject + '-publish', publish_permissions, 'PublishRoleArn'),
    ):
        template['Resources'][role] = github_role(provider, binding, grants)
        template['Outputs'][output] = {'Value': {'Fn::GetAtt': [role, 'Arn']}}
    return template
