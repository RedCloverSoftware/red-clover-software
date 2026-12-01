# Administrator workflows

Each administrator needs a separate **Cognito username/TOTP identity and Payload account**. Cognito permits reaching the service; Payload supplies the CMS identity. They are not synchronized or bound one-to-one. Every Payload user is currently a trusted full administrator. GitHub/AWS publication permissions are separate.

## Accounts and recovery

Create a colleague in the existing Cognito pool with self-sign-up disabled and required TOTP. Create their Payload account through an existing admin session using a distinct email and strong temporary password. Have them complete enrollment/change credentials through the normal gates. Do not share accounts or put passwords in logs/issues.

To offboard, disable Cognito and delete their Payload account from a different admin account; remove GitHub/AWS access separately. Disabling Cognito alone does not necessarily end an established ALB session. Self-deletion is denied, but this is not protection against two admins deleting each other concurrently or privileged Local API maintenance. Keep independent AWS recovery access and backups.

Password-reset email uses a separate SES adapter (`CMS_ADMIN_EMAIL_MODE`, `CMS_ADMIN_EMAIL_FROM`), independent of Contact Settings. In the SES sandbox, each administrator's login mailbox must be eligible. The domain-scoped `cms@redcloversoftware.ca` sender does not create an inbox. Contact readiness does not prove password-reset delivery.

Recovery links still pass through Cognito. A lost TOTP device needs independent AWS recovery first; `CmsAdminMfaEnabled=false` closes administration, **never** bypasses login. Use the [activation/recovery guide](PAYLOAD-EXTERNAL-SECURITY.md). Do not rotate `PAYLOAD_SECRET` or recreate the user pool to solve a browser-session problem.

Local auth email defaults to disabled. Opt-in `CMS_ADMIN_EMAIL_MODE=capture` writes reset links to `apps/cms/.local/admin-outbox` with the supplied commands. Those files contain credentials: never attach, commit or package them. Production capture is refused.

## Full sign-out

Save changes, then use **Sign out**. Its POST server action ends the current Payload session, clears ALB cookie shards and redirects to configured Cognito logout. It does not revoke other devices' sessions. Visiting `/admin/logout` only presents the confirmation form.

Confirm the redirect completes. If sign-out fails, completion is unconfirmed: retry or clear site cookies/close all windows of a dedicated private session. An old deployment with Payload-only logout can leave its AWS session active.

## Editorial safety

[Content](CONTENT.md) owns routine editing instructions. The key safeguards are stable URLs on partial edits, unique draft copies and cleared legacy aliases, a depth-zero Page preview subscription with authenticated media resolution, and publish-before-retire image handling.

Production media deletion checks structured references and saved Page versions, up to 1,000 records per inventory; exceeding that bound refuses deletion. It cannot inventory pasted Markdown URLs, deployed older HTML or concurrent edits. Retaining a small image is preferable to breaking a public page or restore version. S3 versioning alone does not restore deleted Payload rows/relationships.

## When changing the admin integration

The owned Next proxy, guarded REST route, admin entries and server-function boundary must survive Payload scaffolding regeneration. New admin components require a regenerated import map. Keep generated types and full migration history; review unexpected schema deltas rather than accepting a replacement baseline.

Deploy both CMS and Astro when changing their preview bridge. Infrastructure environment/listener changes require a local [AWS release](AWS.md) before application-only CI can proceed. Never add the Astro origin to production admin CSRF or reopen anonymous media metadata access to repair preview.

Manual acceptance checks for the affected workflow:

- Change a title without a URL edit; duplicate a published Page/Study and confirm unique draft URLs and no copied blog alias.
- Select a new preview image and rapidly reorder sections; the newest edit must win. Reload after changing related published content.
- Browse CMS-hosted public images while signed in and after gate expiry; requests must omit CMS credentials.
- Confirm referenced-image deletion and in-place production replacement are refused; follow the replacement workflow instead.
- Confirm sign-out reaches the public landing page and `/admin` needs login again.
- For an actual recovery change, deliberately request one eligible reset email and complete its gate flow. Keep tokens private.

Use harmless drafts. These checks complement automated regressions; they do not require disposable production accounts or repeated real messages.
