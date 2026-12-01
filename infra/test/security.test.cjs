const assert = require('node:assert/strict');
const { test, after } = require('node:test');
const { mkdirSync, mkdtempSync, rmSync } = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const cdk = require('aws-cdk-lib');
const { Template, Match } = require('aws-cdk-lib/assertions');
const { RedCloverInfraStack } = require('../lib/infra-stack.ts');

// Construct the real stack with explicit local context. No CLI, AWS SDK,
// credentials, deployment, or account/zone lookup participates in these tests.
const parent = path.resolve(__dirname, '../../.local');
mkdirSync(parent, { recursive: true });
const outdir = mkdtempSync(path.join(parent, 'cdk-test-'));
after(() => rmSync(outdir, { recursive: true, force: true }));
const app = new cdk.App({
  outdir,
  context: {
    ...require('../cdk.json').context,
    'availability-zones:account=111122223333:region=us-east-1': ['us-east-1a', 'us-east-1b'],
    cmsSubdomain: 'payload',
    cmsImageTag: 'offline-test',
  },
});
const stack = new RedCloverInfraStack(app, 'OfflineSecurityTest', {
  env: { account: '111122223333', region: 'us-east-1' },
  tags: { Project: 'red-clover-astro-payload' },
});
const template = Template.fromStack(stack);
const resources = template.toJSON().Resources;
const ofType = (type) => Object.values(resources).filter((resource) => resource.Type === type);
const resolve = (value) => stack.resolve(value);
const equalToken = (left, right) => JSON.stringify(left) === JSON.stringify(right);
const child = (id) => stack.node.findChild(id);
const asList = (value) => Array.isArray(value) ? value : [value];

function ingress(group) {
  const groupId = resolve(group.securityGroupId);
  const own = resources[stack.getLogicalId(group.node.defaultChild)];
  return [
    ...(own.Properties.SecurityGroupIngress || []),
    ...ofType('AWS::EC2::SecurityGroupIngress').filter((rule) => equalToken(rule.Properties.GroupId, groupId)).map((rule) => rule.Properties),
  ];
}

test('public Fargate addressing cannot expose CMS or PostgreSQL around the ALB', () => {
  for (const [destination, source, port] of [['EcsSg', 'AlbSg', 3000], ['DbSg', 'EcsSg', 5432]]) {
    const rules = ingress(child(destination));
    assert.equal(rules.length, 1, `${destination} must have exactly one trusted ingress path`);
    assert.equal(rules[0].IpProtocol, 'tcp');
    assert.equal(rules[0].FromPort, port);
    assert.equal(rules[0].ToPort, port);
    assert.deepEqual(rules[0].SourceSecurityGroupId, resolve(child(source).securityGroupId));
    assert.equal(rules[0].CidrIp, undefined);
    assert.equal(rules[0].CidrIpv6, undefined);
  }
  template.hasResourceProperties('AWS::RDS::DBInstance', {
    PubliclyAccessible: false,
    DeletionProtection: true,
    DeleteAutomatedBackups: false,
    BackupRetentionPeriod: 7,
  });
  const db = ofType('AWS::RDS::DBInstance')[0];
  assert.equal(db.DeletionPolicy, 'Retain');
  assert.equal(db.UpdateReplacePolicy, 'Retain');
  const subnetGroup = ofType('AWS::RDS::DBSubnetGroup')[0];
  assert.deepEqual(subnetGroup.Properties.SubnetIds, child('RedCloverVpc').isolatedSubnets.map((subnet) => resolve(subnet.subnetId)));
  // Existing unencrypted RDS needs a separate restore/cutover; do not claim
  // encryption here or pin the missing setting as a desirable invariant.
});

test('disabled MFA leaves a closed administrator path, while anonymous forwards stay narrowly bounded', () => {
  const listener = ofType('AWS::ElasticLoadBalancingV2::Listener').find((resource) => resource.Properties.Port === 443);
  assert.deepEqual(listener.Properties.DefaultActions.map((action) => action.Type), ['fixed-response']);
  assert.equal(listener.Properties.DefaultActions[0].FixedResponseConfig.StatusCode, '404');

  const rules = ofType('AWS::ElasticLoadBalancingV2::ListenerRule');
  const closed = rules.find((resource) => resource.Properties.Priority === 10);
  assert.equal(closed.Condition, undefined, 'closed fallback must also exist when MFA is disabled');
  assert.deepEqual(closed.Properties.Actions.map((action) => action.Type), ['fixed-response']);
  assert.equal(closed.Properties.Actions[0].FixedResponseConfig.StatusCode, '403');

  const expected = new Map([
    [3, [['GET', 'HEAD'], ['/api/health', '/api/media/file/*']]],
    [4, [['GET', 'HEAD'], ['/api/pages', '/api/case-studies']]],
    [5, [['GET', 'HEAD'], ['/api/globals/site-settings', '/api/globals/header']]],
    [6, [['GET', 'HEAD'], ['/api/globals/footer']]],
    [7, [['POST', 'OPTIONS'], ['/api/contact']]],
  ]);
  const anonymous = rules.filter((resource) => resource.Properties.Actions.some((action) => action.Type === 'forward') && !resource.Properties.Actions.some((action) => action.Type === 'authenticate-cognito'));
  assert.equal(anonymous.length, expected.size, 'an extra forward may bypass the administrator gate');
  for (const rule of anonymous) {
    const [methods, paths] = expected.get(rule.Properties.Priority) || [];
    assert.ok(methods, `unexpected anonymous forward at priority ${rule.Properties.Priority}`);
    const conditions = Object.fromEntries(rule.Properties.Conditions.map((condition) => [condition.Field, condition]));
    assert.equal(rule.Condition, undefined);
    assert.deepEqual(conditions['host-header'].HostHeaderConfig.Values, ['payload.redcloversoftware.ca']);
    assert.deepEqual(conditions['http-request-method'].HttpRequestMethodConfig.Values, methods);
    assert.deepEqual(conditions['path-pattern'].PathPatternConfig.Values, paths);
  }

  const gated = rules.filter((resource) => resource.Properties.Actions.some((action) => action.Type === 'authenticate-cognito'));
  assert.deepEqual(gated.map((rule) => rule.Properties.Priority).sort((a, b) => a - b), [1, 2, 8]);
  for (const rule of gated) {
    assert.equal(rule.Condition, 'AdminMfaEnabled');
    assert.deepEqual(rule.Properties.Actions.map((action) => action.Type), ['authenticate-cognito', 'forward']);
    assert.ok(rule.Properties.Actions[0].Order < rule.Properties.Actions[1].Order);
  }
  // Credential-bearing content reads must reach Cognito before anonymous rules.
  const credentialHeaders = gated.filter((rule) => rule.Properties.Priority < 3).map((rule) => rule.Properties.Conditions.find((condition) => condition.Field === 'http-header').HttpHeaderConfig);
  assert.deepEqual(credentialHeaders.map((header) => header.HttpHeaderName).sort(), ['authorization', 'cookie']);
});

test('Cognito cannot become a self-registration or password-only administrator gate', () => {
  template.hasResourceProperties('AWS::Cognito::UserPool', {
    AdminCreateUserConfig: { AllowAdminCreateUserOnly: true },
    MfaConfiguration: 'ON',
    EnabledMfas: ['SOFTWARE_TOKEN_MFA'],
    DeletionProtection: 'ACTIVE',
  });
  template.hasResourceProperties('AWS::Cognito::UserPoolClient', {
    GenerateSecret: true,
    AllowedOAuthFlows: ['code'],
    AllowedOAuthScopes: ['openid'],
    CallbackURLs: ['https://payload.redcloversoftware.ca/oauth2/idpresponse'],
  });
  template.hasResourceProperties('AWS::ECS::TaskDefinition', {
    ContainerDefinitions: Match.arrayWith([Match.objectLike({
      Environment: Match.arrayWith([
        { Name: 'CONTACT_TRUST_ALB', Value: 'true' },
        { Name: 'CMS_ADMIN_GATE_ENABLED', Value: { Ref: 'CmsAdminMfaEnabled' } },
      ]),
    })]),
  });
});

test('private versioned media and retained storage survive application replacement', () => {
  const buckets = ofType('AWS::S3::Bucket');
  assert.equal(buckets.length, 2);
  for (const bucket of buckets) {
    assert.deepEqual(bucket.Properties.PublicAccessBlockConfiguration, {
      BlockPublicAcls: true, BlockPublicPolicy: true, IgnorePublicAcls: true, RestrictPublicBuckets: true,
    });
    assert.equal(bucket.Properties.OwnershipControls.Rules[0].ObjectOwnership, 'BucketOwnerEnforced');
    assert.equal(bucket.DeletionPolicy, 'Retain');
    assert.equal(bucket.UpdateReplacePolicy, 'Retain');
  }
  const media = resources[stack.getLogicalId(child('CmsMediaBucket').node.defaultChild)];
  assert.equal(media.Properties.VersioningConfiguration.Status, 'Enabled');
  const repo = ofType('AWS::ECR::Repository')[0];
  assert.equal(repo.Properties.ImageTagMutability, 'IMMUTABLE');
  assert.equal(repo.DeletionPolicy, 'Retain');
  const lifecycle = JSON.parse(repo.Properties.LifecyclePolicy.LifecyclePolicyText);
  assert.ok(lifecycle.rules.every((rule) => rule.selection.tagStatus === 'untagged'), 'tagged rollback images must not expire automatically');
  assert.equal(ofType('AWS::ECS::TaskDefinition')[0].DeletionPolicy, 'Retain');
});

test('runtime IAM can send only through the business SES identity and cannot delete media versions', () => {
  const roleName = resolve(child('CmsTaskDef').taskRole.roleName);
  const policies = ofType('AWS::IAM::Policy').filter((policy) => (policy.Properties.Roles || []).some((role) => equalToken(role, roleName)));
  const statements = policies.flatMap((policy) => policy.Properties.PolicyDocument.Statement).filter((statement) => statement.Effect === 'Allow');
  assert.ok(statements.length);
  const send = statements.filter((statement) => asList(statement.Action).some((action) => action === 'ses:SendEmail'));
  assert.equal(send.length, 1);
  assert.deepEqual(asList(send[0].Resource), [resolve(stack.formatArn({ service: 'ses', resource: 'identity', resourceName: 'redcloversoftware.ca' }))]);
  assert.deepEqual(send[0].Condition, { StringLike: { 'ses:FromAddress': '*@redcloversoftware.ca' } });
  const actions = statements.flatMap((statement) => asList(statement.Action));
  for (const forbidden of ['*', 'ses:*', 'ses:SendRawEmail', 's3:*', 's3:DeleteObjectVersion', 's3:PutObjectAcl', 's3:PutBucketPolicy']) {
    assert.ok(!actions.includes(forbidden), `unexpected runtime permission: ${forbidden}`);
  }
  const container = ofType('AWS::ECS::TaskDefinition')[0].Properties.ContainerDefinitions[0];
  const plain = container.Environment.map((item) => item.Name);
  for (const secret of ['DB_PASS', 'DB_USER', 'PAYLOAD_SECRET', 'RECAPTCHA_API_KEY', 'AWS_ACCESS_KEY_ID', 'AWS_SECRET_ACCESS_KEY']) assert.ok(!plain.includes(secret), `${secret} must not be a plain task environment value`);
  assert.deepEqual(container.Secrets.filter((item) => item.Name).map((item) => item.Name).sort(), ['DB_PASS', 'DB_USER', 'PAYLOAD_SECRET']);
});

test('ordinary infrastructure updates do not take ownership of apex/www or mail DNS', () => {
  const records = ofType('AWS::Route53::RecordSet');
  assert.equal(records.length, 1, 'site DNS requires an explicit cutover workflow');
  assert.equal(records[0].Properties.Name, 'payload.redcloversoftware.ca.');
  assert.equal(records[0].Properties.Type, 'A');
  const distribution = ofType('AWS::CloudFront::Distribution')[0].Properties.DistributionConfig;
  assert.deepEqual(distribution.Aliases, { 'Fn::If': ['AttachSiteAliases', ['www.redcloversoftware.ca', 'redcloversoftware.ca'], []] });
  assert.ok(distribution.ViewerCertificate.AcmCertificateArn, 'deferred aliases still need the target certificate for transfer');
});

test('reCAPTCHA configuration fails closed and exposes its API key only as an exact execution-role secret', () => {
  const container = ofType('AWS::ECS::TaskDefinition')[0].Properties.ContainerDefinitions[0];
  const env = Object.fromEntries(container.Environment.map((item) => [item.Name, item.Value]));
  assert.equal(env.RECAPTCHA_MODE, 'required');
  assert.equal(env.RECAPTCHA_ALLOWED_HOSTNAMES, 'redcloversoftware.ca,www.redcloversoftware.ca');
  assert.equal(env.SITE_BASE_URL, 'https://redcloversoftware.ca', 'preview origin must agree with the canonical redirect');
  assert.deepEqual(env.RECAPTCHA_PROJECT_ID, { Ref: 'RecaptchaProjectId' });
  assert.deepEqual(env.RECAPTCHA_SITE_KEY, { Ref: 'RecaptchaSiteKey' });
  assert.deepEqual(env.RECAPTCHA_MIN_SCORE, { Ref: 'RecaptchaMinScore' });
  const conditional = container.Secrets.find((item) => item['Fn::If']);
  assert.deepEqual(conditional, { 'Fn::If': ['RecaptchaSecretConfigured', { Name: 'RECAPTCHA_API_KEY', ValueFrom: { Ref: 'RecaptchaApiKeySecretArn' } }, { Ref: 'AWS::NoValue' }] });
  const policyId = stack.getLogicalId(child('CmsTaskDef').executionRole.node.findChild('DefaultPolicy').node.defaultChild);
  const policy = resources[policyId];
  assert.equal(policy.Condition, undefined, 'blank setup must not suppress the task through a conditional dependency');
  assert.deepEqual(policy.Properties.Roles, [resolve(child('CmsTaskDef').executionRole.roleName)]);
  assert.deepEqual(policy.Properties.PolicyDocument.Statement.find((statement) => statement['Fn::If']), { 'Fn::If': ['RecaptchaSecretConfigured', { Effect: 'Allow', Action: 'secretsmanager:GetSecretValue', Resource: { Ref: 'RecaptchaApiKeySecretArn' } }, { Ref: 'AWS::NoValue' }] });
  assert.ok(ofType('AWS::ECS::TaskDefinition')[0].DependsOn.includes(policyId), 'the secret grant must exist before ECS can start');
  for (const dependency of ofType('AWS::ECS::TaskDefinition')[0].DependsOn) assert.equal(resources[dependency].Condition, undefined, 'setup must preserve the unconditional CMS task');
  assert.equal(template.toJSON().Parameters.RecaptchaApiKeySecretArn.Default, '');
  assert.ok(!JSON.stringify(template.toJSON().Outputs).includes('RECAPTCHA_API_KEY'));
});

test('site CSP admits the implemented Google providers without advertising or eval permissions', () => {
  const policy = ofType('AWS::CloudFront::ResponseHeadersPolicy')[0].Properties.ResponseHeadersPolicyConfig;
  const csp = policy.SecurityHeadersConfig.ContentSecurityPolicy.ContentSecurityPolicy;
  const directives = new Map(csp.split(';').filter(Boolean).map((part) => { const [name, ...values] = part.trim().split(/\s+/); return [name, values]; }));
  for (const source of ['https://www.google.com/recaptcha/', 'https://www.gstatic.com/recaptcha/', 'https://www.googletagmanager.com']) assert.ok(directives.get('script-src').includes(source));
  for (const source of ['https://www.google.com/recaptcha/', 'https://recaptcha.google.com/recaptcha/']) assert.ok(directives.get('frame-src').includes(source));
  for (const source of ['https://payload.redcloversoftware.ca', 'https://www.googletagmanager.com', 'https://www.google-analytics.com', 'https://region1.google-analytics.com']) assert.ok(directives.get('connect-src').includes(source));
  assert.ok(!csp.includes('unsafe-eval'));
  assert.ok(!csp.includes('doubleclick'));
  assert.deepEqual(directives.get('frame-ancestors'), ["'self'", 'https://payload.redcloversoftware.ca']);
});

test('edge routing consolidates public page URLs without losing query values or breaking staged/asset requests', () => {
  const code = ofType('AWS::CloudFront::Function')[0].Properties.FunctionCode;
  const handler = vm.runInNewContext(code + '\nhandler;', {}, { timeout: 1000 });
  const request = (uri, host = 'redcloversoftware.ca', querystring = {}) => ({ uri, method: 'GET', headers: { host: { value: host } }, querystring });
  const query = { utm_source: { value: 'newsletter%2Fwinter' }, tag: { value: 'one', multiValue: [{ value: 'one' }, { value: 'two%20words' }] } };
  const redirect = handler({ request: request('/services/design/index.html', 'www.redcloversoftware.ca', query) });
  assert.equal(redirect.statusCode, 301);
  assert.equal(redirect.headers.location.value, 'https://redcloversoftware.ca/services/design?utm_source=newsletter%2Fwinter&tag=one&tag=two%20words');
  for (const [from, to] of [['/index.html', '/'], ['/about-us/', '/about-us'], ['/blog/index.html', '/case-studies'], ['/blog/', '/case-studies']]) {
    assert.equal(handler({ request: request(from) }).headers.location.value, to);
  }
  assert.equal(handler({ request: request('/work', 'd-test.cloudfront.net') }).uri, '/work/index.html', 'staging host must not redirect to the live distribution');
  assert.equal(handler({ request: request('/') }).uri, '/index.html');
  assert.equal(handler({ request: request('/preview') }).uri, '/preview/index.html');
  assert.equal(handler({ request: request('/assets/art.png') }).uri, '/assets/art.png');
  assert.equal(handler({ request: request('/fonts/font.woff2', 'www.redcloversoftware.ca') }).headers.location.value, 'https://redcloversoftware.ca/fonts/font.woff2');
  const malicious = handler({ request: request('//external.invalid/', 'www.redcloversoftware.ca') });
  assert.equal(new URL(malicious.headers.location.value).origin, 'https://redcloversoftware.ca');
});

test('release source and runtime-compatible CAPTCHA threshold are retained stack parameters', () => {
  const spec = template.toJSON();
  assert.equal(spec.Outputs.CiDeploymentContract.Value, '2');
  const input = spec.Parameters.CmsApplicationHash;
  assert.equal(input.Default, 'unrecorded');
  assert.match('a'.repeat(64), new RegExp('^(?:' + input.AllowedPattern + ')$'));
  const score = new RegExp(spec.Parameters.RecaptchaMinScore.AllowedPattern);
  for (const value of ['0.1', '0.25', '1', '1.00']) assert.equal(score.test(value), true);
  for (const value of ['0', '0.05', '1.01']) assert.equal(score.test(value), false);
});
