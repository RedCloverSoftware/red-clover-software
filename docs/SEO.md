# Technical SEO

The public site is static HTML. Publishing a Payload record alone does not update
search-visible content: run the site-only publication described in [AWS.md](AWS.md).
The canonical production origin is `https://redcloversoftware.ca`, without `www`
or a trailing slash on page paths. `PUBLIC_SITE_URL` controls the build; malformed
origins fail instead of silently contaminating every canonical and sitemap URL.

## Audit and implemented changes

This is a source audit, with a small live HTTP check on **2026-11-12** (Halifax
date). At that point apex and `www` both returned 200, as did `/contact-us` and
`/contact-us/`. A nonexistent page returned a real 404. Robots and the sitemap
index were reachable and referenced the apex. These observations predate this
release; the changes below are not evidence that AWS has been deployed.

| Area | Source behavior after this release |
| --- | --- |
| Duplicate URLs | CloudFront issues permanent redirects from known `www`, trailing page slashes and `index.html` aliases to the apex/no-slash form. It preserves query parameters and leaves asset paths alone. Unknown distribution hostnames are not forced to production. |
| Canonical signals | HTML canonical, Open Graph, structured identities and sitemap share the same origin/path. Queries and fragments never enter canonical metadata. An unset build origin defaults to the business domain, not localhost. |
| Crawl/index controls | Sitemap excludes preview, errors and old `/blog` URLs. Preview/404 carry `noindex`; real missing paths remain HTTP 404. Robots allows crawling so Google can see `noindex`. Published-only CMS reads exclude drafts from static pages, listings and RSS. |
| Metadata | Managed titles/descriptions expand the same location/contact tokens as visible copy. Share cards include known image dimensions and alt text; custom uploads use their actual metadata rather than invented dimensions. |
| Structured data | Linked Organization, WebSite and WebPage identities; breadcrumbs match visible navigation. Case studies add Article with public title, summary, author and genuine CMS dates. Withheld client names/logos are never copied from private fields into the graph. No invented reviews, offers or prices. |
| Freshness | Article modification dates come from Payload `updatedAt`, never build time. Invalid/future dates and edits predating publication are omitted. Sitemap does not claim every URL changed on each deployment. |
| Discovery | Every page advertises the case-study RSS feed. Feed titles/summaries expand editorial tokens, and feed items link to canonical `/work/<slug>` paths. |
| Routing integrity | System namespaces, including the fixed `/privacy` page, cannot be claimed by CMS pages. A published dynamic page or case study disappearing during a build fails publication instead of creating a misleading 200/not-found or redirect artifact. |
| Rendering/performance | Static crawlable content, semantic headings, self-hosted fonts with swap, existing reduced-motion handling and modest bundled assets remain. Hero uploads now reserve space using real dimensions. No asset-format rewrite or extra animation library was needed. |

`/blog` redirects to `/case-studies` with an HTTP 301. **Legacy detail URLs
`/blog/<old-slug>` still use Astro's static HTML redirect to `/work/<slug>`**.
Passing `301` to `Astro.redirect` does not make S3 send that HTTP status. Google
recognizes an immediate meta refresh as a permanent redirect, but a real edge
301 is preferable for clients and avoids the intermediate HTML request. They are
excluded from the sitemap. If old
articles have meaningful inbound links, add a reviewed legacy-slug mapping to the
CloudFront redirect function and update it alongside future slug changes. Do not
redirect every old slug to the index: that discards the article destination.

## Publishing case studies that remain discoverable

- Keep approved stories linked from `/case-studies`. The default study listing's
  `limit: 0` means all stories; an authored V2 section list is authoritative, so
  deleting or limiting that listing can orphan older work. Use relevant service
  pages to link to useful studies as the archive grows.
- Give each study a descriptive title, useful summary and representative public
  share/lead image with alt text. The bundled branded share image is a fallback,
  not a substitute for a screenshot that explains the work. Do not put a private
  client's name in public copy or image metadata when their identity is withheld.
- Keep the original publication date. Save substantive changes normally; do not
  change dates solely to suggest freshness. An ordinary redeploy changes no dates.
- Keep published slugs stable. A rename needs an explicit old-to-new HTTP redirect;
  a canonical tag alone does not rescue a broken incoming link.
- A case study should lead naturally to the relevant service or contact page.
  Measure actual form acceptance and mailto intent using [ANALYTICS.md](ANALYTICS.md),
  then use Search Console queries/pages to understand which stories attract
  potential clients. Pricing schema is deliberately absent because quotes follow
  contact and there is no public price to mark up.

## Release and owner checks

Deploy the infrastructure redirect changes and publish the site. Check status and
`Location` without following redirects, for example
`curl -I https://www.redcloversoftware.ca/contact-us/`. Expect a direct 301 to
`https://redcloversoftware.ca/contact-us`; the target must return 200. Check an
unknown path returns 404, then inspect one new case study's rendered metadata,
images, mobile layout, internal links and contact flow.

Verify a Search Console Domain property using its exact provided DNS TXT record;
preserve all SES/mail records. Submit
`https://redcloversoftware.ca/sitemap-index.xml`. Use URL Inspection on the homepage
and a representative published study, and Google's Rich Results Test for Article
and Breadcrumb syntax. Structured data makes content understandable; it does not
guarantee a rich result or ranking.

No Search Console account, ranking history, complete live CMS content audit,
Lighthouse run or field Core Web Vitals was available in this audit. Measure the
real deployed homepage and an image-heavy study before adding performance work.
PageSpeed Insights may initially lack field data at low traffic; use its lab
diagnostics carefully rather than treating a single score as business impact.

## Regression coverage and source references

`tests/site/seo.test.ts` protects canonical identities, script-safe JSON-LD,
truthful dates/images and private-field exclusion. `tests/e2e/seo.spec.ts` checks
emitted HTML, sitemap, robots, preview exclusion and actual 404 behavior against
synthetic content. The infrastructure suite executes the synthesized edge
redirect function. These complement each other: a passing local fixture cannot
prove a deployed HTTP response. See [TESTING.md](TESTING.md) for commands.

Primary references: Google on [canonical signals](https://developers.google.com/search/docs/crawling-indexing/consolidate-duplicate-urls),
[URL moves and redirects](https://developers.google.com/search/docs/crawling-indexing/site-move-with-url-changes),
[redirect status and meta refresh](https://developers.google.com/search/docs/crawling-indexing/301-redirects),
[index controls](https://developers.google.com/search/docs/crawling-indexing/control-what-you-share),
[Article structured data](https://developers.google.com/search/docs/appearance/structured-data/article)
and [sitemaps](https://developers.google.com/search/docs/crawling-indexing/sitemaps/overview).
