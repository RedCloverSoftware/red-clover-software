# Astro site and browser preview

Read [architecture](../../docs/ARCHITECTURE.md) and
[content](../../docs/CONTENT.md) before changing page composition.

- The output is static. CMS edits appear after a site-only publication; preview
  is an editor aid and is never evidence of deployed HTML.
- Keep CMS transport in `src/lib/cms.ts` / `cmsClient.ts`. Production builds use
  `CMS_REQUIRED=true`; do not silently publish fallback content on fetch failure.
  Preserve explicit pagination and separate Pages/Case Studies publication filters.
- Route files supply page-level hero/SEO and render managed sections. Shared
  legacy conversion belongs in `packages/content`, not per-route fallbacks.
- Keep `ContentSections.astro` and `preview/live.ts` consistent. Test both empty
  V2 sections and legacy input when changing section conversion.
- Sanitize editorial Markdown and use the shared URL helpers. External links,
  image URLs and `set:html` are trust boundaries, not formatting details.
- Contact submits directly to the CMS origin. Keep errors accessible and retain
  a visitor's message on failure; browser tests mock delivery only at that boundary.
  Obtain a fresh reCAPTCHA token per attempt; emit the detail-free success event
  only when `deliveryAccepted` is true. Honeypot/capture success is not a lead.
- Keep analytics behind consent and canonical-origin eligibility. Never add
  automatic field/link scraping, a second Google loader or raw URL parameters.
  The exact event and GTM contracts live in [analytics](../../docs/ANALYTICS.md).
- SEO dates describe real CMS publication/modification, never rebuild time.
  Canonicals, sitemap routes and structured data must agree; see [SEO](../../docs/SEO.md).
- `/case-studies` lists `case-studies`; details use `/work/<slug>`. `/blog` and
  old post slugs are compatibility redirects. Preview must stay out of indexing.
- `src/env.d.ts` documents IDE environment hints; `.env.example` gives local
  configuration. Never add private delivery values to `PUBLIC_*`.

Use `pnpm test:unit` for content/client changes, `pnpm test:e2e` for browser and
rendering changes. The latter builds fixture content, uses isolated local ports
and never submits to SES. See [testing](../../docs/TESTING.md) for prerequisites.
