# reCAPTCHA setup and operation

The form uses **score-based reCAPTCHA v3 on Google Cloud**, with `enterprise.js`
in the browser and `CreateAssessment` on the CMS. Google recommends that API for
new custom integrations. The word “Enterprise” in the API name does not require
an enterprise subscription. This implementation does **not** use the old
`siteverify` endpoint or a legacy reCAPTCHA secret key.

## Create the Google credentials

1. In [Google Cloud Console](https://console.cloud.google.com/), select or create
   a project owned by the business. Record its **project ID**, not its display
   name or numeric project number.
2. Enable the [reCAPTCHA Enterprise API](https://console.cloud.google.com/apis/library/recaptchaenterprise.googleapis.com).
   Billing is optional while the organization stays within the free allowance.
3. Open **Fraud Defense / reCAPTCHA → Keys → Create key**. Choose **Web**, then
   **score-based** (`Website • score`, the v3 equivalent). Keep domain verification
   enabled. Add `redcloversoftware.ca`; Google's domain setting includes its
   subdomains, while this application's server checks only the configured exact
   hostnames. Do not choose checkbox, policy-based, Universal or a test key.
4. Copy the **Key ID**. This is the public site key. Use a separate key for staging;
   do not add localhost to the production key or enable fixed test scores there.
5. In **APIs & Services → Credentials**, create an **API key**. Restrict its APIs
   to **reCAPTCHA Enterprise API** (`recaptchaenterprise.googleapis.com`) only.
   This is the private server credential, distinct from the public site key.

The server runs on AWS. Browser-referrer restrictions are wrong for this API
key. The current Fargate setup has no stable outbound IP, so a fixed server-IP
restriction is not usable without an egress change. Keep the API restriction,
store the credential only in Secrets Manager and rotate it if exposed. Workload
Identity Federation is an alternative if eliminating the long-lived API key
later justifies the extra cross-cloud configuration.

The code sends the private key in `X-Goog-Api-Key`, not a URL query parameter.
Do not put the API key in Astro, `PUBLIC_*`, GitHub variables, CloudFormation
plaintext parameters, contact settings, logs or a source ZIP.

## Connect the existing AWS stack

In **AWS Secrets Manager**, in the CMS region (`us-east-1` for this project):

1. Choose **Store a new secret → Other type of secret → Plaintext**.
2. Replace the editor contents with the raw Google API key only, without JSON,
   quotes or a trailing newline. Use the default `aws/secretsmanager` encryption
   key. Choose a clear name such as `red-clover/recaptcha-api-key`.
3. Save and copy its ARN. The deployment accepts the ARN; it never asks you to
   paste the key into a shell command. The ECS execution role receives access to
   that exact secret. A customer-managed KMS key would need separately reviewed
   decrypt permissions and is not this setup's default.

Use the intended stack/profile and a new unused image tag. Substitute the three
public identifiers/ARN below; the API key itself is absent:

```bash
python3 scripts/aws/deploy.py --profile saas-admin --stack RedCloverWebsiteStack deploy-cms --image-tag recaptcha-UNIQUE --recaptcha-project-id GOOGLE_PROJECT_ID --recaptcha-site-key SITE_KEY --recaptcha-api-key-secret-arn SECRET_ARN --recaptcha-min-score 0.5
```

Then publish the matching static form:

```bash
python3 scripts/aws/deploy.py --profile saas-admin --stack RedCloverWebsiteStack publish
```

Normal deployment requires the CAPTCHA configuration before it stops writers.
The wrapper retains these settings on later releases when flags are omitted.
Application-only GitHub releases read the public build values from stack outputs;
they do not read the Google API key. Infrastructure changes must be applied
locally before the normal CI fingerprint gate accepts this source.

The new CMS rejects submissions from an old form that has no token. Publish both
halves in the same maintenance window; the ordinary email link remains available.
Blank or mismatched configuration fails closed instead of silently disabling
protection. After changing the stored API key, replace/redeploy the CMS task:
ECS injects secrets at task start, not on every request.

| Setting | Where it belongs |
| --- | --- |
| `PUBLIC_RECAPTCHA_SITE_KEY` | Astro build; public site key |
| `RECAPTCHA_SITE_KEY` | CMS; the same public site key |
| `RECAPTCHA_PROJECT_ID` | CMS; Google Cloud project ID |
| `RECAPTCHA_API_KEY` | CMS task secret only; private restricted API key |
| `RECAPTCHA_ALLOWED_HOSTNAMES` | CMS; exact apex/www hostnames, no wildcard |
| `RECAPTCHA_MIN_SCORE` | CMS; starts at `0.5`, valid range `0.1` through `1` |
| `RECAPTCHA_MODE` | `required` in production; `disabled` only for local non-SES capture/disabled delivery |

For local content/form work, use the examples' explicit disabled mode with local
capture. For real Google integration testing, use a separate staging score key,
matching hostnames and credentials. Never weaken production checks for a test.

## What is checked

The browser loads Google's script on first form focus (or submission), only on
form pages. Editor preview does not load it. It gets a fresh token after ordinary
form validation when submitting, with the fixed action
`contact_submit`. A retry obtains a new token. The backend checks token validity,
action, configured site key, exact hostname and submitting origin, failed client
signal collection, age of at most
two minutes, and a finite score at or above the threshold. Tokens cannot be reused
across concurrent requests; the database stores an expiring hash, not the token.
Timeouts, malformed responses, quota errors or missing configuration send no mail.
No automatic retry reuses an uncertain token.

The assessment includes the token, site key/action, bounded browser user-agent
and trusted visitor IP to support risk analysis. It does not include the
visitor's name, email address or message. The application does not log these
assessment credentials or visitor-IP values; the privacy page describes Google's
security processing separately from optional analytics.

reCAPTCHA sets the necessary `_GRECAPTCHA` cookie when executed. Google's current
Cloud FAQ describes Google as a processor under the Cloud Data Processing
Addendum from 2 April 2026 and recommends removing the former Google
Privacy Policy/Terms “apply” wording. Keep the site's own security-processing
disclosure current. The badge may be hidden while the visible notice **“This
site is protected by reCAPTCHA.”** remains beside the form.

Before calling Google, shared PostgreSQL reservations allow at most **6
verification attempts/client/15 minutes, 60/hour globally and 200/day globally**.
Rejected verification consumes only that budget, not the delivery allowance.
Successful verification then faces the existing **3 sends/client/15 minutes,
30/hour and 100/day** limits. These use the trusted ALB peer, not a client-supplied
IP field. Origin checks, body limits, honeypot and final email validation remain.

This defeats missing/forged/replayed tokens and common action/hostname bypasses;
it cannot guarantee that a well-equipped bot or paid human solver gets a low
score. Shared-network visitors may share a limit, and attackers can exhaust a
budget temporarily. Keep the email fallback and monitor failures. Do not count
CAPTCHA rejection as a lost GA4 lead or send form data to analytics.

## Initial cost and calibration

Pricing checked **12 November 2026**, in USD before tax/exchange conversion:

| Usage/service | Expected monthly charge |
| --- | --- |
| Low initial traffic, e.g. 100–1,000 form verifications | **$0 reCAPTCHA** within the shared free allowance |
| Up to 10,000 assessments across the Google organization | $0 |
| 10,001–100,000 assessments, with billing enabled | $8 flat fee |
| Usage above 100,000 | $0.001 for each assessment above that band |
| One dedicated AWS Secrets Manager secret | About $0.40, plus $0.05 per 10,000 secret API calls |
| Standard GTM and GA4 | $0 product fees; no 360 subscription needed |

One normal form submission needs one assessment; merely reading a case study
does not create a server assessment. This endpoint's 200/day cap permits at most
6,200 assessments in a 31-day month if the shared ledger is preserved. The Google
free allowance is organization-wide, including other sites/projects. This is a
local bound, not a provider-wide spending guarantee; other API users or a stolen
API key can incur separate usage. Existing SES/hosting costs continue.

Without billing, exhausted `CreateAssessment` quota returns an error and the form
refuses delivery. Enable billing only if continuation beyond the allowance is
wanted, and configure usage/billing alerts. Ordinary alert-only budgets do not
cap spending. Do not assume Google will silently allow unverified submissions.

Start at `0.5`. Review the contact action's Google dashboard after real traffic
accumulates, especially during the first week; low traffic and staging scores
can differ from mature production scores. Watch rejection rates and inbox spam,
not just raw average scores. Do not set a production testing score or lower the
threshold to zero to make a failed setup pass. The free configuration can expose
only a subset of score levels, so `0.5` commonly separates `0.3` from `0.7`.

## Before calling the rollout complete

- Run `check-contact` to confirm local configuration and SES readiness. It does
  not prove that Google accepts the API key or that an email reaches the inbox.
- On the deployed site, deliberately submit one normal enquiry and confirm the
  branded email, plain-text alternative and Reply-To. Check Google's dashboard
  for the expected action/host; do not log or share tokens/API keys.
- Check missing/expired/low-score paths using isolated automated fixtures or a
  separate staging key. Confirm that the message stays in the form on failure.
- Keep the protected-by-reCAPTCHA notice and link to the site's privacy page
  visible, even when hiding the badge. Its security processing and necessary
  cookie remain separate from optional GA4 consent.

## Primary references

- [Current web setup and credential preparation](https://docs.cloud.google.com/recaptcha/docs/prepare-environment)
- [Create website keys](https://docs.cloud.google.com/recaptcha/docs/create-key-website)
- [v3 and Cloud terminology](https://docs.cloud.google.com/recaptcha/docs/reconcile-legacy-terminology)
- [Backend assessments and supported AWS authentication](https://docs.cloud.google.com/recaptcha/docs/create-assessment-website)
- [API-key headers](https://docs.cloud.google.com/docs/authentication/api-keys-use) and [restrictions](https://docs.cloud.google.com/docs/authentication/api-keys)
- [Assessment interpretation](https://docs.cloud.google.com/recaptcha/docs/interpret-assessment-website)
- [Current cookie, badge and data-processing guidance](https://docs.cloud.google.com/recaptcha/docs/faq)
- [Google pricing](https://docs.cloud.google.com/recaptcha/docs/billing-information) and [alert budgets](https://docs.cloud.google.com/billing/docs/how-to/budgets)
- [AWS Secrets Manager pricing](https://aws.amazon.com/secrets-manager/pricing/)
- [Standard GA4](https://marketingplatform.google.com/about/analytics/) and [GTM](https://marketingplatform.google.com/about/tag-manager/compare/)
