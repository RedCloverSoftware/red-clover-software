# Contact form

Every Contact Form block submits to Payload's `/api/contact`. The CMS verifies reCAPTCHA, then sends a branded HTML email with a plain-text alternative to one configured SES recipient; the visitor's mailbox is `Reply-To`. No messages are saved as Payload documents, and no credentials or private recipient are exposed to Astro.

[reCAPTCHA setup](RECAPTCHA.md) covers Google credentials, production rollout and cost. [Analytics](ANALYTICS.md) explains why only an SES-accepted response counts as a form enquiry, while a mailto click is recorded separately as intent.

## Configure delivery

In **Administration → Contact Settings**, set a valid recipient and sender, then enable submissions. Enabled settings are validated against the merged saved/submitted values, including partial edits. The sender must belong to `CONTACT_SENDER_DOMAIN`. The public **Site Settings → Contact email** is separate: it supplies visible email links and structured data.

Both the server delivery mode and Contact Settings must permit delivery. Defaults are disabled. Changing the recipient takes effect on the next request without rebuilding Astro. Administrator password-reset email uses independent configuration and is unaffected by the form switch.

| Mode | Effect |
| --- | --- |
| `disabled` | Returns unavailable; no delivery |
| `capture` | Development only: private JSON under the CMS working directory's `.local/contact-outbox`; response says no email was sent |
| `ses` | Sends through SES with the server's AWS credential chain/task role |

For local capture, set `CONTACT_DELIVERY_MODE=capture` and `RECAPTCHA_MODE=disabled` in `apps/cms/.env`, keep `CONTACT_TRUST_ALB=false`, leave the site's public reCAPTCHA key blank, restart CMS and enable valid Contact Settings. This bypass works only in local development with capture/disabled delivery; production builds and SES require verification. The supplied commands run CMS from `apps/cms`, so captures are in `apps/cms/.local/contact-outbox`. Keep them out of source/support ZIPs and remove them when finished. Capture is refused in production mode. Do not use `ses` locally unless a real send is intended.

## Production readiness

[Setup-email](AWS.md) verifies the `redcloversoftware.ca` SES identity/DKIM in us-east-1 without replacing receiving-mail DNS. In the regional SES sandbox, the configured recipient must also be verified; production access removes that recipient restriction. The task role is domain/sender-scoped.

Deploy schema/application/infrastructure changes through the existing-stack workflow. Preserve the `contact-rate-limits` unique-key constraint and migration history. The wrapper takes `CMS_URL` and browser-facing `PUBLIC_CMS_URL` from the selected stack's `CmsUrl`.

```bash
python3 scripts/aws/deploy.py --profile saas-admin --stack RedCloverWebsiteStack check-contact
```

This checks reCAPTCHA configuration/hostname coverage, private settings, SES sending status, DKIM, sender domain, custom MAIL FROM constraints and sandbox recipient eligibility. It sends **no message** and prints no mailboxes. It cannot establish that Google accepts the API key. Publishing also requires this check and a rendered form targeting the selected CMS.

After a deliberate production publication, submit one normal enquiry and confirm inbox receipt and Reply-To. SES acceptance is not proof of inbox placement. Automated tests use isolated fakes/capture and cannot establish delivery, reputation or mailbox filtering.

## Behavior and failure boundaries

| Boundary | Contract |
| --- | --- |
| Browser form | Each attempt gets a fresh token and sends a snapshot of the fields. A pending request blocks repeat sends while visitors can keep typing or tab away. A persistent status announces progress and the result. Errors retain the entire draft. Success clears the form only if its values still match the submission. The direct email also works without JavaScript. |
| Request parsing | Exact allowed origins and seven named fields, including the token; one UTF-8 URL-encoded body; no duplicate/unknown fields, invalid escapes, compression or invalid lengths. Maximum 64 KiB and 10-second body read. |
| Mail content | Fixed recipient/sender/subject; one validated Reply-To; no attachment or visitor autoresponder. Final renderer revalidates all data, then HTML-escapes every dynamic text value. No visitor input is used as template markup, a link target or CSS. Plain text is also included. |
| Prose policy | Normalize Unicode/spacing, reject the whole suspicious submission rather than silently deleting content. Messages are 20–6,000 characters with enough letter/word content; scripts without spaces have separate handling. |
| Early admission | At most four active handlers, 12 attempts/client/minute and 60/process/minute before body/DB work. These reset on restart. |
| Human-risk check | Shared assessment budgets (6/client/15 minutes, 60/hour, 200/day), hashed one-use token claim, then Google validity/action/hostname/age/score checks. Failures do not consume mail quota. See [reCAPTCHA](RECAPTCHA.md). |
| Shared send quotas | PostgreSQL unique-key reservations: 3 attempts/client/15 minutes, 30/hour globally and 100/day globally, including failed/uncertain delivery. DB failure denies delivery. |
| Retry uncertainty | No automatic SES send retry: SendEmail is not idempotent. A network failure can mean delivery is uncertain; the browser keeps the text. |

The hidden honeypot discards simple bots with a generic success response; it never sets `deliveryAccepted`. Only SES acceptance does that, and local capture also leaves it false. Prose rules intentionally reject code/logs/opaque tokens and some legitimate technical enquiries; the displayed email link is the alternative. Neither prose validation nor reCAPTCHA proves human authorship. Origin headers can be forged outside browsers. Fixed quota windows permit bursts across boundaries, and later failed reservations may consume earlier slots. These are application safeguards, not a distributed-flood defense or a hard spending limit.

Production client identity trusts only the final **ALB-appended** `X-Forwarded-For` address; the task must accept traffic only from ALB and ALB must retain append mode. Invalid/missing trusted addresses fail closed. IPv6 is normalized/grouped by /64; IPv4-mapped IPv6 shares its IPv4 allowance. A household/office may share one quota. Local requests ignore that header unless trust is explicitly enabled; never enable trust on a directly exposed server. Stored reservations contain keyed hashes/expiry metadata, not raw IP/email/message.

## Useful diagnosis

- Unavailable: check server mode, Contact Settings, sender domain and SES readiness.
- Verification failed: check matching site keys, project/API restriction, exact hostnames, score dashboard and quotas. Google errors fail closed; use email while diagnosing rather than disabling production checks.
- Rejected text: retain the message, read the error and use the ordinary email link for code/logs; do not weaken fixed mail headers.
- Quota response: wait for the stated window; do not retry repeatedly or clear production reservations.
- Uncertain delivery: check CMS error class and SES metrics, then the inbox. Do not log message bodies or blindly resend.
- Preview-only failure: verify both applications are from the same release and inspect the CMS parent/iframe session.

Changing a sender domain or inserting another proxy requires reviewing IAM, `CONTACT_SENDER_DOMAIN`, origins and trusted-IP handling together.
