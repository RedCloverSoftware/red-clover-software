import * as cdk from 'aws-cdk-lib';
import { Construct } from 'constructs';
import * as ec2 from 'aws-cdk-lib/aws-ec2';
import * as rds from 'aws-cdk-lib/aws-rds';
import * as ecs from 'aws-cdk-lib/aws-ecs';
import * as ecr from 'aws-cdk-lib/aws-ecr';
import * as elbv2 from 'aws-cdk-lib/aws-elasticloadbalancingv2';
import * as s3 from 'aws-cdk-lib/aws-s3';
import * as cloudfront from 'aws-cdk-lib/aws-cloudfront';
import * as origins from 'aws-cdk-lib/aws-cloudfront-origins';
import * as acm from 'aws-cdk-lib/aws-certificatemanager';
import * as route53 from 'aws-cdk-lib/aws-route53';
import * as targets from 'aws-cdk-lib/aws-route53-targets';
import * as secretsmanager from 'aws-cdk-lib/aws-secretsmanager';
import * as backup from 'aws-cdk-lib/aws-backup';
import * as events from 'aws-cdk-lib/aws-events';
import * as iam from 'aws-cdk-lib/aws-iam';
import * as logs from 'aws-cdk-lib/aws-logs';
import * as cognito from 'aws-cdk-lib/aws-cognito';
import * as albActions from 'aws-cdk-lib/aws-elasticloadbalancingv2-actions';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { resolve } from 'node:path';

export class RedCloverInfraStack extends cdk.Stack {
  constructor(scope: Construct, id: string, props?: cdk.StackProps) {
    super(scope, id, props);

    const domainName = 'redcloversoftware.ca';
    const siteDomain = `www.${domainName}`;
    // deploy.py reads CmsUrl from this stack on every later invocation and
    // supplies the same context, including during first-launch promotion.
    const cmsSubdomain = String(this.node.tryGetContext('cmsSubdomain') ?? 'cms');
    if (!/^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(cmsSubdomain) || cmsSubdomain === 'www') {
      throw new Error('cmsSubdomain must be one lowercase DNS label other than www');
    }
    const cmsDomain = `${cmsSubdomain}.${domainName}`;

    // First deployment omits ECS until an image has been pushed to ECR.
    const cmsImageTag = new cdk.CfnParameter(this, 'CmsImageTag', {
      type: 'String', default: String(this.node.tryGetContext('cmsImageTag') ?? 'latest'),
      allowedPattern: '[A-Za-z0-9_][A-Za-z0-9_.-]{0,127}',
      description: 'Immutable ECR release tag. CI changes this parameter using the existing template.',
    });
    new cdk.CfnParameter(this, 'CmsApplicationHash', {
      type: 'String', default: 'unrecorded', allowedPattern: 'unrecorded|[a-f0-9]{64}',
      description: 'CMS image source fingerprint established by its release, retained on service-only updates.',
    });
    const deployCms = this.node.tryGetContext('deployCms') !== 'false';
    const cmsDesiredCount = Number(this.node.tryGetContext('cmsDesiredCount') ?? 1);
    if (![0, 1].includes(cmsDesiredCount)) throw new Error('cmsDesiredCount must be 0 or 1');
    const cmsServiceCount = new cdk.CfnParameter(this, 'CmsDesiredCount', {
      type: 'Number', allowedValues: ['0', '1'], default: cmsDesiredCount,
      description: 'Zero during controlled migrations; one for normal production service.',
    });
    // Keep this file list and byte framing aligned with scripts/aws/ci_common.py.
    // CI must not silently ignore an infrastructure change in a source release.
    const infraHash = createHash('sha256');
    for (const name of ['infra/bin/infra.ts', 'infra/cdk.json', 'infra/lib/infra-stack.ts', 'infra/package-lock.json', 'infra/package.json']) {
      infraHash.update(name + '\0');
      infraHash.update(readFileSync(resolve(__dirname, '../..', name)));
      infraHash.update('\0');
    }
    new cdk.CfnOutput(this, 'ApplicationInfraHash', { value: infraHash.digest('hex') });
    new cdk.CfnOutput(this, 'CiDeploymentContract', { value: '2' });
    // Retained parameter: later image releases preserve an operator's resize.
    const cmsCpu = new cdk.CfnParameter(this, 'CmsCpu', {
      type: 'String', allowedValues: ['256', '512'], default: '256',
      description: 'Low-traffic CMS CPU units; 512 restores the former capacity. Memory stays at 1 GiB.',
    });

    // Public integration identifiers are retained parameters, not build-machine
    // environment guesses. The API key itself is never a CloudFormation value.
    const recaptchaProjectId = new cdk.CfnParameter(this, 'RecaptchaProjectId', {
      type: 'String', default: '', allowedPattern: '^$|^[a-z][a-z0-9-]{4,28}[a-z0-9]$',
      description: 'Google Cloud project ID owning the score-based reCAPTCHA key. Blank leaves contact closed pending setup.',
    });
    const recaptchaSiteKey = new cdk.CfnParameter(this, 'RecaptchaSiteKey', {
      type: 'String', default: '', allowedPattern: '^$|^[A-Za-z0-9_-]{20,200}$',
      description: 'Public score-based reCAPTCHA website key used by both the static client and server assessment.',
    });
    const recaptchaApiKeySecretArn = new cdk.CfnParameter(this, 'RecaptchaApiKeySecretArn', {
      type: 'String', default: '',
      allowedPattern: '^$|^arn:aws:secretsmanager:us-east-1:[0-9]{12}:secret:[A-Za-z0-9/_+=.@-]+-[A-Za-z0-9]{6}$',
      description: 'Existing same-account Secrets Manager secret containing the restricted Google API key as its entire string. Use the default AWS-managed key; never put the API key here.',
    });
    const recaptchaSecretConfigured = new cdk.CfnCondition(this, 'RecaptchaSecretConfigured', {
      expression: cdk.Fn.conditionNot(cdk.Fn.conditionEquals(recaptchaApiKeySecretArn.valueAsString, '')),
    });
    const recaptchaMinScore = new cdk.CfnParameter(this, 'RecaptchaMinScore', {
      type: 'String', default: '0.5', allowedPattern: '^0\\.[1-9][0-9]*$|^1(?:\\.0+)?$',
      description: 'Minimum accepted reCAPTCHA score, between 0.1 and 1; start at 0.5 and review false positives.',
    });
    const googleTagManagerId = new cdk.CfnParameter(this, 'GoogleTagManagerId', {
      type: 'String', default: '', allowedPattern: '^$|^GTM-[A-Z0-9]{4,20}$',
      description: 'Public GTM web container ID. Leave both analytics IDs blank until configured; site analytics remain opt-in.',
    });
    const googleAnalyticsMeasurementId = new cdk.CfnParameter(this, 'GoogleAnalyticsMeasurementId', {
      type: 'String', default: '', allowedPattern: '^$|^G-[A-Z0-9]{4,20}$',
      description: 'Public GA4 web measurement ID, also used for the analytics revocation kill switch.',
    });

    const cmsAdminMfaEnabled = new cdk.CfnParameter(this, 'CmsAdminMfaEnabled', {
      type: 'String', allowedValues: ['true', 'false'], default: 'false',
      description: 'Enable Cognito/TOTP after creating the sole administrator. False closes administrator access; it never exposes a bare Payload login.',
    });
    const adminMfaCondition = new cdk.CfnCondition(this, 'AdminMfaEnabled', {
      expression: cdk.Fn.conditionEquals(cmsAdminMfaEnabled.valueAsString, 'true'),
    });

    // Explicit opt-in prevents record conflicts with existing apex/www records.
    const manageSiteDns = this.node.tryGetContext('manageSiteDns') === 'true';
    // Retained as a CloudFormation parameter across CMS/image deployments.
    // A new distribution can be prepared while the old site still owns its names.
    const siteAliasesEnabled = new cdk.CfnParameter(this, 'SiteAliasesEnabled', {
      type: 'String', allowedValues: ['true', 'false'], default: 'true',
      description: 'Attach apex/www only after the existing CloudFront aliases are transferred.',
    });
    const attachSiteAliases = new cdk.CfnCondition(this, 'AttachSiteAliases', {
      expression: cdk.Fn.conditionEquals(siteAliasesEnabled.valueAsString, 'true'),
    });

    // 1. Networking (Zero NAT Gateway to eliminate idle costs)
    const vpc = new ec2.Vpc(this, 'RedCloverVpc', {
      maxAzs: 2,
      natGateways: 0,
      subnetConfiguration: [
        { name: 'Public', subnetType: ec2.SubnetType.PUBLIC, cidrMask: 24 },
        { name: 'Isolated', subnetType: ec2.SubnetType.PRIVATE_ISOLATED, cidrMask: 24 },
      ],
    });

    // 2. Existing production DNS zone. Import the supplied exact zone rather
    // than relying on a name lookup that can select another matching zone.
    const hostedZone = route53.HostedZone.fromHostedZoneAttributes(this, 'Zone', {
      hostedZoneId: 'Z04275671DBKK3Z387X6L',
      zoneName: domainName,
    });

    // 3. Certificates
    const cmsCert = new acm.Certificate(this, 'CmsCert', {
      domainName: cmsDomain,
      validation: acm.CertificateValidation.fromDns(hostedZone),
    });

    // CloudFront requires a cert in us-east-1.
    const siteCert = new acm.DnsValidatedCertificate(this, 'SiteCert', {
      domainName: siteDomain,
      subjectAlternativeNames: [domainName],
      hostedZone,
      region: 'us-east-1',
    });

    // 4. Database & Backups
    const dbSecret = new secretsmanager.Secret(this, 'DbSecret', {
      generateSecretString: {
        secretStringTemplate: JSON.stringify({ username: 'payload' }),
        generateStringKey: 'password',
        excludeCharacters: '"@/\\',
      },
    });

    const dbSecurityGroup = new ec2.SecurityGroup(this, 'DbSg', { vpc, allowAllOutbound: false });

    const db = new rds.DatabaseInstance(this, 'CmsDatabase', {
      engine: rds.DatabaseInstanceEngine.postgres({ version: rds.PostgresEngineVersion.VER_16 }),
      instanceType: ec2.InstanceType.of(ec2.InstanceClass.T4G, ec2.InstanceSize.MICRO),
      vpc,
      vpcSubnets: { subnetType: ec2.SubnetType.PRIVATE_ISOLATED },
      credentials: rds.Credentials.fromSecret(dbSecret),
      databaseName: 'payload',
      securityGroups: [dbSecurityGroup],
      multiAz: false,
      publiclyAccessible: false,
      allocatedStorage: 20,
      deletionProtection: true,
      deleteAutomatedBackups: false,
      backupRetention: cdk.Duration.days(7),
      removalPolicy: cdk.RemovalPolicy.RETAIN,
      // Do not add storageEncrypted here as an ordinary upgrade: changing it
      // replaces an existing instance. Audit the live value, then plan a separate
      // encrypted snapshot restore/cutover if the original instance is unencrypted.
    });

    // Backup Plan: Once a month, keep for 3 months.
    // CDK's default vault name is deterministic for the construct path. Include
    // the stack instance UUID so a retained vault from a failed creation cannot
    // collide with a new stack created under the same human-readable name.
    const backupVault = new backup.BackupVault(this, 'RedCloverBackupVault', {
      backupVaultName: cdk.Fn.join('', ['rc-vault-', cdk.Fn.select(2, cdk.Fn.split('/', cdk.Aws.STACK_ID))]),
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    const backupPlan = new backup.BackupPlan(this, 'MonthlyDbBackup', {
      backupVault,
    });

    backupPlan.addRule(
      new backup.BackupPlanRule({
        scheduleExpression: events.Schedule.cron({ minute: '0', hour: '5', day: '1', month: '*' }),
        deleteAfter: cdk.Duration.days(90),
      }),
    );

    backupPlan.addSelection('DbSelection', {
      resources: [backup.BackupResource.fromRdsDatabaseInstance(db)],
    });

    // 5. ECS, Fargate, and ALB
    const payloadSecret = new secretsmanager.Secret(this, 'PayloadSecret', {
      generateSecretString: { passwordLength: 32 },
    });

    const cluster = new ecs.Cluster(this, 'CmsCluster', { vpc });

    const repository = new ecr.Repository(this, 'CmsRepo', {
      imageScanOnPush: true,
      imageTagMutability: ecr.TagMutability.IMMUTABLE,
      // Never expire tagged rollback releases behind the operator's back.
      lifecycleRules: [{ tagStatus: ecr.TagStatus.UNTAGGED, maxImageAge: cdk.Duration.days(7) }],
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    // Media persists independently of Fargate's ephemeral filesystem. Payload
    // proxies reads, so the bucket stays private and needs no public policy.
    const mediaBucket = new s3.Bucket(this, 'CmsMediaBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      enforceSSL: true,
      encryption: s3.BucketEncryption.S3_MANAGED,
      objectOwnership: s3.ObjectOwnership.BUCKET_OWNER_ENFORCED,
      versioned: true,
      lifecycleRules: [{
        noncurrentVersionExpiration: cdk.Duration.days(30),
        abortIncompleteMultipartUploadAfter: cdk.Duration.days(1),
      }],
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    if (deployCms) {

      const taskDefinition = new ecs.FargateTaskDefinition(this, 'CmsTaskDef', {
        memoryLimitMiB: 1024,
        cpu: 256,
      });
      // Both accepted CPU values support 1 GiB. Set the parameter on the L1
      // resource so the L2 sizing validator never sees an unresolved number.
      (taskDefinition.node.defaultChild as ecs.CfnTaskDefinition).cpu = cmsCpu.valueAsString;
      // Keep previous revisions for inspection/recovery. Task-definition metadata
      // has no running-task charge; this avoids a global deregistration grant to CI.
      (taskDefinition.node.defaultChild as ecs.CfnTaskDefinition).applyRemovalPolicy(cdk.RemovalPolicy.RETAIN);

      const container = taskDefinition.addContainer('CmsContainer', {
        image: ecs.ContainerImage.fromEcrRepository(repository, cmsImageTag.valueAsString),
        logging: ecs.LogDrivers.awsLogs({ streamPrefix: 'CmsLogs', logRetention: logs.RetentionDays.ONE_MONTH }),
        environment: {
          NODE_ENV: 'production',
          CMS_PUBLIC_URL: `https://${cmsDomain}`,
          SITE_BASE_URL: `https://${domainName}`,
          CORS_ORIGINS: `https://${cmsDomain},https://${siteDomain},https://${domainName}`,
          DB_HOST: db.instanceEndpoint.hostname,
          DB_NAME: 'payload',
          S3_BUCKET: mediaBucket.bucketName,
          S3_REGION: this.region,
          SES_REGION: this.region,
          CONTACT_DELIVERY_MODE: 'ses',
          CONTACT_ALLOWED_ORIGINS: `https://${siteDomain},https://${domainName}`,
          CONTACT_SENDER_DOMAIN: domainName,
          CONTACT_TRUST_ALB: 'true',
          RECAPTCHA_MODE: 'required',
          RECAPTCHA_PROJECT_ID: recaptchaProjectId.valueAsString,
          RECAPTCHA_SITE_KEY: recaptchaSiteKey.valueAsString,
          RECAPTCHA_ALLOWED_HOSTNAMES: `${domainName},${siteDomain}`,
          RECAPTCHA_MIN_SCORE: recaptchaMinScore.valueAsString,
          CMS_ADMIN_EMAIL_MODE: 'ses',
          CMS_ADMIN_EMAIL_FROM: `cms@${domainName}`,
        },
        secrets: {
          DB_USER: ecs.Secret.fromSecretsManager(dbSecret, 'username'),
          DB_PASS: ecs.Secret.fromSecretsManager(dbSecret, 'password'),
          PAYLOAD_SECRET: ecs.Secret.fromSecretsManager(payloadSecret),
        },
        portMappings: [{ containerPort: 3000 }],
      });
      // A blank ARN is a setup state, never a generated/fake Google credential.
      // Keep CMS content/admin available while the contact handler/check fail
      // closed. When configured, only ECS startup can read this exact secret;
      // the running task role and GitHub release role receive no secret access.
      const taskResource = taskDefinition.node.defaultChild as ecs.CfnTaskDefinition;
      taskResource.addPropertyOverride('ContainerDefinitions.0.Secrets.3', cdk.Fn.conditionIf(
        recaptchaSecretConfigured.logicalId,
        { Name: 'RECAPTCHA_API_KEY', ValueFrom: recaptchaApiKeySecretArn.valueAsString },
        cdk.Aws.NO_VALUE,
      ));
      // Condition the statement, not the policy resource: depending on a
      // conditional resource would suppress the entire task when setup is blank.
      // Preserve all CDK-managed ECR/log/database grants and their logical IDs.
      const executionPolicy = taskDefinition.executionRole!.node.findChild('DefaultPolicy') as iam.Policy;
      const executionPolicyResource = executionPolicy.node.defaultChild as iam.CfnPolicy;
      executionPolicyResource.addPropertyOverride('PolicyDocument.Statement', cdk.Lazy.any({
        produce: () => [
          ...executionPolicy.document.toJSON().Statement,
          cdk.Fn.conditionIf(
            recaptchaSecretConfigured.logicalId,
            { Effect: 'Allow', Action: 'secretsmanager:GetSecretValue', Resource: recaptchaApiKeySecretArn.valueAsString },
            cdk.Aws.NO_VALUE,
          ),
        ],
      }));
      taskResource.node.addDependency(executionPolicyResource);
      // Current-object access is sufficient for Payload and content import.
      // A compromised CMS must not delete retained historical versions or set ACLs.
      taskDefinition.addToTaskRolePolicy(new iam.PolicyStatement({
        actions: ['s3:ListBucket', 's3:GetBucketLocation', 's3:ListBucketMultipartUploads'],
        resources: [mediaBucket.bucketArn],
      }));
      taskDefinition.addToTaskRolePolicy(new iam.PolicyStatement({
        actions: ['s3:GetObject', 's3:PutObject', 's3:DeleteObject', 's3:AbortMultipartUpload', 's3:ListMultipartUploadParts'],
        resources: [mediaBucket.arnForObjects('*')],
      }));
      // Verify/reuse this SES identity in the stack's region before enabling
      // Contact Settings. No SMTP keys, wildcard identities or client-side secrets.
      taskDefinition.addToTaskRolePolicy(new iam.PolicyStatement({
        actions: ['ses:SendEmail'],
        resources: [this.formatArn({ service: 'ses', resource: 'identity', resourceName: domainName })],
        conditions: { StringLike: { 'ses:FromAddress': `*@${domainName}` } },
      }));
      // Deployment readiness reads SES status; it never sends a test message.
      taskDefinition.addToTaskRolePolicy(new iam.PolicyStatement({
        actions: ['ses:GetAccount'], resources: ['*'],
      }));
      taskDefinition.addToTaskRolePolicy(new iam.PolicyStatement({
        actions: ['ses:GetEmailIdentity'],
        resources: [this.formatArn({ service: 'ses', resource: 'identity', resourceName: '*' })],
      }));

      const albSecurityGroup = new ec2.SecurityGroup(this, 'AlbSg', { vpc, allowAllOutbound: false });
      albSecurityGroup.addIngressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(443));
      albSecurityGroup.addIngressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(80));

      const ecsSecurityGroup = new ec2.SecurityGroup(this, 'EcsSg', { vpc, allowAllOutbound: false });
      ecsSecurityGroup.addIngressRule(albSecurityGroup, ec2.Port.tcp(3000));
      dbSecurityGroup.addIngressRule(ecsSecurityGroup, ec2.Port.tcp(5432));
      albSecurityGroup.addEgressRule(ecsSecurityGroup, ec2.Port.tcp(3000), 'CMS traffic and target health checks');
      ecsSecurityGroup.addEgressRule(dbSecurityGroup, ec2.Port.tcp(5432), 'CMS database TLS');
      // AWS APIs, ALB identity verification and Google reCAPTCHA assessments use HTTPS.
      // Public task addressing avoids NAT/interface-endpoint idle charges; task
      // ingress remains ALB-only. The VPC resolver is not filtered by SG rules.
      ecsSecurityGroup.addEgressRule(ec2.Peer.anyIpv4(), ec2.Port.tcp(443), 'AWS APIs, ALB public keys and reCAPTCHA assessments');

      const service = new ecs.FargateService(this, 'CmsService', {
        cluster,
        taskDefinition,
        assignPublicIp: true,
        vpcSubnets: { subnetType: ec2.SubnetType.PUBLIC },
        securityGroups: [ecsSecurityGroup],
        desiredCount: cmsDesiredCount,
        minHealthyPercent: 0,
        maxHealthyPercent: 100,
        healthCheckGracePeriod: cdk.Duration.seconds(120),
        circuitBreaker: { rollback: true },
      });
      (service.node.defaultChild as ecs.CfnService).desiredCount = cmsServiceCount.valueAsNumber;

      const alb = new elbv2.ApplicationLoadBalancer(this, 'CmsAlb', {
        vpc,
        internetFacing: true,
        securityGroup: albSecurityGroup,
      });
      // Contact throttling trusts only the final, ALB-appended client address.
      alb.setAttribute('routing.http.xff_header_processing.mode', 'append');
      alb.setAttribute('routing.http.xff_client_port.enabled', 'false');
      alb.setAttribute('routing.http.drop_invalid_header_fields.enabled', 'true');
      alb.setAttribute('routing.http.desync_mitigation_mode', 'strictest');
      alb.setAttribute('idle_timeout.timeout_seconds', '30');

      const listener = alb.addListener('HttpsListener', {
        port: 443,
        certificates: [cmsCert],
        sslPolicy: elbv2.SslPolicy.TLS13_RES,
        defaultAction: elbv2.ListenerAction.fixedResponse(404, { contentType: 'text/plain', messageBody: 'Not found' }),
      });

      const cmsTargets = listener.addTargets('EcsTargets', {
        targets: [service],
        port: 3000,
        protocol: elbv2.ApplicationProtocol.HTTP,
        conditions: [elbv2.ListenerCondition.hostHeaders([cmsDomain])],
        priority: 10,
        healthCheck: {
          path: '/api/health',
          interval: cdk.Duration.seconds(30),
          timeout: cdk.Duration.seconds(5),
          healthyThresholdCount: 2,
          unhealthyThresholdCount: 2,
          healthyHttpCodes: '200',
        },
      });
      // Keep the existing target group and listener-rule identities. Its former
      // unconditional forward was a fail-open path whenever MFA was disabled.
      const ungatedRule = listener.node.findAll().find((node): node is elbv2.CfnListenerRule => node instanceof elbv2.CfnListenerRule && node.priority === 10);
      if (!ungatedRule) throw new Error('Expected the existing CMS forwarding rule at priority 10.');
      ungatedRule.actions = [{ type: 'fixed-response', fixedResponseConfig: { statusCode: '403', contentType: 'text/plain', messageBody: 'Administrator access is closed until its identity gate is enabled.' } }];

      // Separate identity gate for changing administrator IPs. Payload keeps
      // its own login/access checks and never trusts ALB claims as a CMS login.
      const adminPool = new cognito.UserPool(this, 'CmsAdminPool', {
        selfSignUpEnabled: false,
        signInAliases: { username: true },
        signInCaseSensitive: false,
        mfa: cognito.Mfa.REQUIRED,
        mfaSecondFactor: { otp: true, sms: false },
        accountRecovery: cognito.AccountRecovery.NONE,
        passwordPolicy: { minLength: 16, requireDigits: true, requireLowercase: true, requireUppercase: true, requireSymbols: true, tempPasswordValidity: cdk.Duration.days(1) },
        deletionProtection: true,
        removalPolicy: cdk.RemovalPolicy.RETAIN,
      });
      (adminPool.node.defaultChild as cognito.CfnUserPool).userPoolTier = 'LITE';
      const adminDomain = adminPool.addDomain('LoginDomain', {
        cognitoDomain: { domainPrefix: cdk.Fn.join('', ['rc-', cdk.Fn.select(2, cdk.Fn.split('/', cdk.Aws.STACK_ID))]) },
      });
      const adminClient = adminPool.addClient('AlbClient', {
        generateSecret: true,
        preventUserExistenceErrors: true,
        supportedIdentityProviders: [cognito.UserPoolClientIdentityProvider.COGNITO],
        oAuth: { flows: { authorizationCodeGrant: true }, scopes: [cognito.OAuthScope.OPENID],
          callbackUrls: [`https://${cmsDomain}/oauth2/idpresponse`], logoutUrls: [`https://${domainName}/`] },
      });
      container.addEnvironment('CMS_ADMIN_GATE_ENABLED', cmsAdminMfaEnabled.valueAsString);
      container.addEnvironment('CMS_ALB_ARN', alb.loadBalancerArn);
      container.addEnvironment('CMS_ADMIN_CLIENT_ID', adminClient.userPoolClientId);
      container.addEnvironment('CMS_ADMIN_ISSUER', `https://cognito-idp.${this.region}.amazonaws.com/${adminPool.userPoolId}`);
      container.addEnvironment('CMS_ADMIN_LOGIN_ORIGIN', adminDomain.baseUrl());
      container.addEnvironment('CMS_ADMIN_LOGOUT_URI', `https://${domainName}/`);
      const authenticateAdmin = () => new albActions.AuthenticateCognitoAction({
        userPool: adminPool, userPoolClient: adminClient, userPoolDomain: adminDomain,
        scope: 'openid', sessionCookieName: 'RCAdminSession', sessionTimeout: cdk.Duration.minutes(30),
        allowHttpsOutbound: false, // Conditional, explicit egress rule below.
        next: elbv2.ListenerAction.forward([cmsTargets]),
      });
      // Published-read paths can also return draft/admin data to an authenticated
      // Payload caller. Gate credential-bearing GET/HEAD requests BEFORE their
      // public bypass, so a Payload token alone cannot bypass the second layer.
      [['cookie', '*payload-token*'], ['authorization', '*']].forEach(([header, pattern], index) => {
        const rule = new elbv2.ApplicationListenerRule(this, `CmsCredentialMfaRule${index}`, {
          listener, priority: index + 1,
          conditions: [elbv2.ListenerCondition.hostHeaders([cmsDomain]), elbv2.ListenerCondition.httpRequestMethods(['GET', 'HEAD']), elbv2.ListenerCondition.pathPatterns(['/api/*']), elbv2.ListenerCondition.httpHeader(header, [pattern])],
          action: authenticateAdmin(),
        });
        (rule.node.defaultChild as elbv2.CfnListenerRule).cfnOptions.condition = adminMfaCondition;
      });
      // Exact collection/global reads; never wildcard /api/* or all GETs.
      // Host + GET/HEAD + two paths fit ALB's five-comparison rule limit.
      const publicReads = [
        ['/api/health', '/api/media/file/*'],
        ['/api/pages', '/api/case-studies'],
        ['/api/globals/site-settings', '/api/globals/header'],
        ['/api/globals/footer'],
      ];
      publicReads.forEach((paths, index) => listener.addAction(`PublishedRead${index}`, {
        priority: index + 3,
        conditions: [elbv2.ListenerCondition.hostHeaders([cmsDomain]), elbv2.ListenerCondition.httpRequestMethods(['GET', 'HEAD']), elbv2.ListenerCondition.pathPatterns(paths)],
        action: elbv2.ListenerAction.forward([cmsTargets]),
      }));
      listener.addAction('PublicContact', {
        priority: 7,
        conditions: [elbv2.ListenerCondition.hostHeaders([cmsDomain]), elbv2.ListenerCondition.httpRequestMethods(['POST', 'OPTIONS']), elbv2.ListenerCondition.pathPatterns(['/api/contact'])],
        action: elbv2.ListenerAction.forward([cmsTargets]),
      });
      const adminGate = new elbv2.ApplicationListenerRule(this, 'CmsAdminMfaRule', {
        listener, priority: 8,
        conditions: [elbv2.ListenerCondition.hostHeaders([cmsDomain])],
        action: authenticateAdmin(),
      });
      (adminGate.node.defaultChild as elbv2.CfnListenerRule).cfnOptions.condition = adminMfaCondition;
      const identityEgress = new ec2.CfnSecurityGroupEgress(this, 'AlbIdentityHttps', {
        groupId: albSecurityGroup.securityGroupId, ipProtocol: 'tcp', fromPort: 443, toPort: 443,
        cidrIp: '0.0.0.0/0', description: 'Enabled MFA gate: Cognito token/user-info HTTPS endpoints',
      });
      identityEgress.cfnOptions.condition = adminMfaCondition;
      // The old priority-10 rule no longer associates the target group. Make
      // the always-present public forwards ready before ECS registers targets,
      // including an upgrade from the original pre-hardening deployment.
      for (const node of listener.node.findAll()) {
        if (node instanceof elbv2.CfnListenerRule && typeof node.priority === 'number' && node.priority >= 3 && node.priority <= 7) service.node.addDependency(node);
      }
      new cdk.CfnOutput(this, 'CmsAdminUserPoolId', { value: adminPool.userPoolId });
      new cdk.CfnOutput(this, 'CmsAdminClientId', { value: adminClient.userPoolClientId });
      new cdk.CfnOutput(this, 'CmsAdminLoginDomain', { value: adminDomain.baseUrl() });
      new cdk.CfnOutput(this, 'CmsAdminMfaActive', { value: cmsAdminMfaEnabled.valueAsString });
      new cdk.CfnOutput(this, 'CmsAlbArn', { value: alb.loadBalancerArn });

      alb.addListener('HttpListener', {
        port: 80,
        defaultAction: elbv2.ListenerAction.redirect({ protocol: 'HTTPS', port: '443', host: cmsDomain, permanent: true }),
      });

      // CMS DNS Record
      new route53.ARecord(this, 'CmsDnsRecord', {
        zone: hostedZone,
        recordName: cmsSubdomain,
        target: route53.RecordTarget.fromAlias(new targets.LoadBalancerTarget(alb)),
      });
      new cdk.CfnOutput(this, 'CmsClusterName', { value: cluster.clusterName });
      new cdk.CfnOutput(this, 'CmsServiceName', { value: service.serviceName });
      new cdk.CfnOutput(this, 'CmsTaskFamily', { value: taskDefinition.family });
      new cdk.CfnOutput(this, 'CmsTaskDefinitionArn', { value: taskDefinition.taskDefinitionArn });
    }

    // 6. Astro Static Site (S3 + CloudFront + HSTS + HTTP/3)
    const siteBucket = new s3.Bucket(this, 'SiteBucket', {
      blockPublicAccess: s3.BlockPublicAccess.BLOCK_ALL,
      enforceSSL: true,
      encryption: s3.BucketEncryption.S3_MANAGED,
      objectOwnership: s3.ObjectOwnership.BUCKET_OWNER_ENFORCED,
      removalPolicy: cdk.RemovalPolicy.RETAIN,
    });

    const responseHeadersPolicy = new cloudfront.ResponseHeadersPolicy(this, 'SecurityHeaders', {
      securityHeadersBehavior: {
        // CloudFront requires CSP in the dedicated security-header settings.
        // Allow the Payload Live Preview iframe without X-Frame-Options DENY
        // or SAMEORIGIN, either of which would block this separate CMS origin.
        contentSecurityPolicy: {
          // Astro hydration/JSON-LD and the gallery's dynamic styles currently
          // require inline allowances. Sanitization remains the XSS boundary;
          // removing these allowances requires build-generated script hashes.
          // Analytics deliberately excludes Ads/DoubleClick and unsafe-eval.
          // CSP permits a provider; the page's consent controller still decides
          // whether GTM is loaded. reCAPTCHA is separate contact-abuse protection.
          contentSecurityPolicy: `default-src 'self'; script-src 'self' 'unsafe-inline' https://www.google.com/recaptcha/ https://www.gstatic.com/recaptcha/ https://www.googletagmanager.com; style-src 'self' 'unsafe-inline'; img-src 'self' https: data:; font-src 'self'; connect-src 'self' https://${cmsDomain} https://www.google.com/recaptcha/ https://www.googletagmanager.com https://www.google-analytics.com https://region1.google-analytics.com https://analytics.google.com https://region1.analytics.google.com; frame-src 'self' https://www.google.com/recaptcha/ https://recaptcha.google.com/recaptcha/; frame-ancestors 'self' https://${cmsDomain}; object-src 'none'; base-uri 'none'; upgrade-insecure-requests`,
          override: true,
        },
        strictTransportSecurity: {
          accessControlMaxAge: cdk.Duration.days(365),
          includeSubdomains: true,
          override: true,
        },
        contentTypeOptions: { override: true },
        referrerPolicy: { referrerPolicy: cloudfront.HeadersReferrerPolicy.STRICT_ORIGIN_WHEN_CROSS_ORIGIN, override: true },
        xssProtection: { protection: false, override: true },
      },
      customHeadersBehavior: { customHeaders: [
        { header: 'Permissions-Policy', value: 'camera=(), microphone=(), geolocation=(), payment=(), usb=()', override: true },
      ] },
    });

    const cleanUrlRewriteFunction = new cloudfront.Function(this, 'CleanUrlRewriteFunction', {
      code: cloudfront.FunctionCode.fromInline(String.raw`
function handler(event) {
  var request = event.request;
  var uri = request.uri;
  var canonical = uri;
  var host = request.headers.host ? request.headers.host.value.toLowerCase() : '';

  // Normalize only the lowercase, extensionless page namespace. Asset paths
  // and encoded/ambiguous paths are not decoded or turned into redirects.
  if (uri === '/index.html') canonical = '/';
  else if (/^(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)+\/index\.html$/.test(uri)) canonical = uri.slice(0, -11);
  else if (/^(?:\/[a-z0-9]+(?:-[a-z0-9]+)*)+\/$/.test(uri)) canonical = uri.slice(0, -1);
  if (canonical === '/blog') canonical = '/case-studies';

  // Preserve access to the staging distribution before alias cutover. Only
  // the known www alias redirects to the canonical live host.
  var canonicalHost = host === '${siteDomain}';
  if (canonicalHost || canonical !== uri) {
    var query = [];
    Object.keys(request.querystring || {}).forEach(function(key) {
      var field = request.querystring[key];
      var values = field.multiValue || [field];
      values.forEach(function(item) { query.push(key + '=' + item.value); });
    });
    // CloudFront preserves the encoded query representation; do not double
    // encode attribution values or discard repeated parameters on redirect.
    var suffix = query.length ? '?' + query.join('&') : '';
    var target = (canonicalHost ? 'https://${domainName}' : '') + canonical + suffix;
    target = target.replace(/[\u0000-\u0020\u007f#]/g, function(character) { return encodeURIComponent(character); });
    return { statusCode: 301, statusDescription: 'Moved Permanently', headers: { location: { value: target } } };
  }

  if (uri === '/') {
    request.uri = '/index.html';
    return request;
  }
  if (!uri.includes('.')) {
    request.uri = uri + '/index.html';
    return request;
  }

  return request;
}
      `),
    });

    const distribution = new cloudfront.Distribution(this, 'SiteDistribution', {
      enableIpv6: true,
      priceClass: cloudfront.PriceClass.PRICE_CLASS_100,
      defaultBehavior: {
        origin: origins.S3BucketOrigin.withOriginAccessControl(siteBucket),
        viewerProtocolPolicy: cloudfront.ViewerProtocolPolicy.REDIRECT_TO_HTTPS,
        cachePolicy: cloudfront.CachePolicy.CACHING_OPTIMIZED,
        responseHeadersPolicy,
        functionAssociations: [
          {
            function: cleanUrlRewriteFunction,
            eventType: cloudfront.FunctionEventType.VIEWER_REQUEST,
          },
        ],
      },
      domainNames: [siteDomain, domainName],
      certificate: siteCert,
      minimumProtocolVersion: cloudfront.SecurityPolicyProtocol.TLS_V1_2_2021,
      httpVersion: cloudfront.HttpVersion.HTTP2_AND_3,
      defaultRootObject: 'index.html',
      errorResponses: [403, 404].map((status) => ({ httpStatus: status, responseHttpStatus: 404, responsePagePath: '/404.html', ttl: cdk.Duration.seconds(30) })),
    });
    // Keep the certificate attached even during staging, as required for an
    // atomic same-account alias transfer. Only the alias list is conditional.
    (distribution.node.defaultChild as cloudfront.CfnDistribution).addPropertyOverride(
      'DistributionConfig.Aliases',
      cdk.Fn.conditionIf(attachSiteAliases.logicalId, [siteDomain, domainName], []),
    );

    if (manageSiteDns) {
      new route53.ARecord(this, 'SiteWwwRecord', {
        zone: hostedZone,
        recordName: 'www',
        target: route53.RecordTarget.fromAlias(new targets.CloudFrontTarget(distribution)),
      });

      new route53.ARecord(this, 'SiteApexRecord', {
        zone: hostedZone,
        target: route53.RecordTarget.fromAlias(new targets.CloudFrontTarget(distribution)),
      });

      new route53.AaaaRecord(this, 'SiteWwwIpv6Record', {
        zone: hostedZone,
        recordName: 'www',
        target: route53.RecordTarget.fromAlias(new targets.CloudFrontTarget(distribution)),
      });

      new route53.AaaaRecord(this, 'SiteApexIpv6Record', {
        zone: hostedZone,
        target: route53.RecordTarget.fromAlias(new targets.CloudFrontTarget(distribution)),
      });
    }

    new cdk.CfnOutput(this, 'CmsUrl', {
      value: `https://${cmsDomain}`,
    });

    new cdk.CfnOutput(this, 'SiteUrl', {
      value: `https://${domainName}`,
    });

    new cdk.CfnOutput(this, 'SiteWwwUrl', {
      value: `https://${siteDomain}`,
    });

    new cdk.CfnOutput(this, 'SiteDistributionId', {
      value: distribution.distributionId,
    });

    new cdk.CfnOutput(this, 'SiteDistributionDomainName', {
      value: distribution.distributionDomainName,
    });

    new cdk.CfnOutput(this, 'CmsEcrRepositoryName', {
      value: repository.repositoryName,
    });
    new cdk.CfnOutput(this, 'SiteBucketName', { value: siteBucket.bucketName });
    new cdk.CfnOutput(this, 'CmsMediaBucketName', { value: mediaBucket.bucketName });
    new cdk.CfnOutput(this, 'RecaptchaProjectIdOutput', { value: recaptchaProjectId.valueAsString }).overrideLogicalId('RecaptchaProjectId');
    new cdk.CfnOutput(this, 'RecaptchaSiteKeyOutput', { value: recaptchaSiteKey.valueAsString }).overrideLogicalId('RecaptchaSiteKey');
    new cdk.CfnOutput(this, 'RecaptchaMinScoreOutput', { value: recaptchaMinScore.valueAsString }).overrideLogicalId('RecaptchaMinScore');
    new cdk.CfnOutput(this, 'RecaptchaApiKeySecretArnOutput', { value: recaptchaApiKeySecretArn.valueAsString }).overrideLogicalId('RecaptchaApiKeySecretArn');
    new cdk.CfnOutput(this, 'GoogleTagManagerIdOutput', { value: googleTagManagerId.valueAsString }).overrideLogicalId('GoogleTagManagerId');
    new cdk.CfnOutput(this, 'GoogleAnalyticsMeasurementIdOutput', { value: googleAnalyticsMeasurementId.valueAsString }).overrideLogicalId('GoogleAnalyticsMeasurementId');
  }
}
