# Continue after a successful first-launch import

Use this only while a newly imported target is still being launched. An already-live site follows [AWS operations](AWS.md). Earlier owner evidence confirmed a completed import; it is not a reason to repeat promotion, seed, staging conversion or initial migration generation.

## Keep the imported database

Preserve the exact successful export, initial production credentials, `.local` receipts, private environments, uploads, generated types and complete migration history. The source includes the supplied baseline history; keep any newer owner-generated files. Dependency versions come from the current manifests/lockfiles, not old launch logs.

Run the relevant [checks](TESTING.md). Generate/review only a needed **incremental** migration against the preserved snapshots. Never replace an applied baseline, run `schema:sync` against production or rerun an already-recorded migration. A completed import followed by startup failure is a startup/release problem, not a reason to import again.

## Start the reviewed image

For a **completed import left stopped on a staged target**, configure the three reCAPTCHA values in [Google setup](RECAPTCHA.md). Apply the current infrastructure and CMS revision with a new unique tag, keeping the service stopped. Later runs retain the stored Google values.

```bash
python3 scripts/aws/deploy.py --profile saas-admin --stack RedCloverWebsiteStack deploy-cms --keep-stopped --image-tag launch-UNIQUE --recaptcha-site-key "$RECAPTCHA_SITE_KEY" --recaptcha-project-id "$RECAPTCHA_PROJECT_ID" --recaptcha-api-key-secret-arn "$RECAPTCHA_SECRET_ARN"
```

Enroll the operator and activate the [Cognito/TOTP administrator gate](PAYLOAD-EXTERNAL-SECURITY.md) while retaining the zero desired count. Read and verify the exact stack ARN, then use it to start only the staged, populated revision.

```bash
aws cloudformation describe-stacks --profile saas-admin --region us-east-1 --stack-name RedCloverWebsiteStack --query 'Stacks[0].StackId' --output text
```

```bash
python3 scripts/aws/deploy.py --profile saas-admin --stack RedCloverWebsiteStack start-imported-admin --stack-id "$APPLICATION_STACK_ARN"
```

The command requires a healthy staged stack, zero distribution aliases, current image source, an active administrator gate, a fully stopped task family, existing users/pages and disabled Contact Settings. It changes only the retained desired count. Sign in with Cognito and the existing Payload administrator to enable the intended sender and recipient. If the initial import already started the service, go directly to the private settings check. For an already live installation use the [existing-stack release](GITHUB-ACTIONS.md).

## Review content and contact

Check imported Pages, published/current-draft separation, Case Studies, media and navigation. Confirm intended Home/Contact publication and a Contact Form block. Contact Settings were imported disabled: review the recipient/sender, then enable. SES sandbox recipient eligibility still applies; domain verification does not prove inbox delivery.

```bash
python3 scripts/aws/deploy.py --profile saas-admin --stack RedCloverWebsiteStack check-contact
```

## Finish the selected publication path

If apex/www remain on another distribution:

```bash
python3 scripts/aws/deploy.py --profile saas-admin --stack RedCloverWebsiteStack publish --stage-only
```

```bash
python3 scripts/aws/deploy.py --profile saas-admin --stack RedCloverWebsiteStack cutover-site
```

Review the staged site and saved plan, then use its printed exact apply command. [CloudFront cutover](CLOUDFRONT-CUTOVER.md) owns the transfer; [TXT recovery](ALIAS-TXT-RECOVERY.md) handles missing proof. Alias association changes live routing before DNS. Resume the original plan after partial progress.

If the target already owns both aliases and its CloudFormation parameter agrees, use ordinary `publish` instead. A stage-only upload is refused once it would change live content.

Confirm public pages, uploaded images, redirects and one deliberate enquiry's inbox receipt/Reply-To. Subsequent edits use site-only publication; subsequent code uses normal existing-stack releases. Do not transfer content again.
