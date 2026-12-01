# Payload CMS

Read [the content guide](../../docs/CONTENT.md) for schema/rendering changes and
[the security boundary](../../docs/PAYLOAD-EXTERNAL-SECURITY.md) for HTTP/access changes.

- Public REST reads are an allowlist in `security/httpBoundary.ts` and bounded
  anonymous Local API calls in `security/publicReads.ts`. Do not forward cookies,
  user objects or arbitrary query predicates into that Local API.
- Production administrator access requires verified ALB identity at proxy,
  REST, admin rendering and server-action boundaries. Disabled gate configuration
  closes administration. Headers merely present are not authenticated identity.
- `cors` permits anonymous site reads; admin CSRF trusts only the CMS origin in
  production. Preview media resolution uses the authenticated CMS server action,
  not a public metadata endpoint. Preserve anonymous CORS on raster URLs.
- Contact delivery goes through `contact/handler.ts`: bounded admission, origin
  and body checks, validation, private settings, shared assessment quotas,
  atomic token claims, Google verification and shared send quotas before SES.
  Verification failure must send no mail; local bypass must never permit SES or
  production. Revalidate at `contact/email.ts` and escape all dynamic HTML text.
  The verifier API key is an ECS secret, never a `PUBLIC_*` value or URL parameter.
  Quotas can consume earlier reservations on later failure; do not promise
  exactly-once mail delivery or refund allowances without an abuse review.
- Public media metadata is denied. Uploads are byte-checked raster files.
  Production replacement is blocked; publish references to a new file before
  retiring the old one. Current references do not cover previously deployed HTML.
- Users are trusted full administrators with separate Cognito identities.
  Preserve self-deletion prevention and complete Payload/ALB/Cognito logout.
- `payload-types.ts` and `app/(payload)/admin/importMap.js` are generated and
  tracked. Regenerate with package scripts after matching schema/component
  changes. Never edit generated types to conceal a schema mismatch.
- Add migrations to the real history; never rewrite old migrations/snapshots.
  Local schema push is not migration validation. See [testing](../../docs/TESTING.md)
  for a disposable PostgreSQL run with schema push disabled.

Run focused CMS tests with `pnpm test:unit`; use `pnpm test:integration` with the
documented disposable DB for access, migration or quota changes. These tests do
not prove Cognito, RDS TLS or SES delivery in a deployed account.
