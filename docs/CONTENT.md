# Editing and publishing

Normal editing never needs a seed, import or migration. Use the existing Payload admin. [Local setup](LOCAL.md) covers empty databases; [legacy conversion](SECTION-MODULARITY-RELEASE.md) applies only to older content that has not yet been converted.

## What an editor controls

| Place | Public effect |
| --- | --- |
| Pages | Path, title, hero, SEO and ordered body sections |
| Case Studies | The sole publication type: summary, image, date, byline, optional project facts and sections |
| Header / Footer | Shared navigation and surrounding copy |
| Site Settings | Public email, location/social links, shared studio photos and public defaults |
| Contact Settings | Private forwarding recipient, sender and acceptance switch; never embedded in HTML |

Sections cover text, feature cards, process, statistics, FAQs, callouts, galleries, service cards, products, case-study listings, studio photographs, contact forms and tickers. Add, remove and reorder them. `layoutVersion: 2` means an empty section list is intentionally empty. Legacy fields remain stored for compatibility; they are not a second editor.

Heroes and SEO remain page-level fields. Hiding the designed hero preserves an accessible H1. Service pages' **Service card** metadata controls their appearance in Service cards blocks; published custom service pages can join those lists.

Gallery source is explicit: shipped screenshots, selected uploads, a screenshot sheet or the first Home gallery. Clearing selected uploads leaves an empty gallery. Choose shipped images to restore the bundled set.

On Home, the carousel announces the caption and position when a visitor uses Previous or Next. On Work, the published captures appear together in a responsive list of figures, including with JavaScript off. An inherited gallery follows Home’s first gallery with its own source. If a cleared portfolio still has the original six-site introduction, the site directs visitors to the case studies. Custom captions and introductions remain editable in Payload.

## Drafts, URLs and publication

Pages use Payload's `_status` controls. Case Studies use their **Status** field (`draft` / `published`). A draft is excluded from public lists and static paths. Case Studies appear at `/case-studies` and `/work/<slug>`. Legacy `/blog/<slug>` redirects exist only for published studies with an explicit legacy alias; `/blog` redirects to the listing. The hidden Posts archive is not a public feed.

Title/body edits preserve an existing path or slug. Paths use lowercase segments with letters, digits and hyphens; system/detail prefixes are reserved. Duplicates start as drafts with unique copy URLs; Case Study duplicates drop the original legacy alias. Review the URL before publishing. A deliberate URL change does not create a redirect automatically, and invalid published routes stop a required static build.

**Publish in Payload, then rebuild/upload Astro.** The production site is a static snapshot. Use business Actions `site-only` or the workstation [publish command](AWS.md). Saving a draft changes neither the published CMS record nor deployed HTML. Changing private Contact Settings is the exception: the next submission reads the new settings immediately.

## Preview

Open a Page's Live Preview eye icon with both applications available. The CMS iframe receives unsaved draft data; a CMS-origin authenticated action resolves selected image metadata. Reload after a session expires. Never reopen public media metadata access to fix preview.

Related published content loads when the iframe opens, so reload after publishing a related service or study. Contact submission is disabled inside preview. Case Studies and globals do not have the Page Live Preview workflow; review their saved/published static result. Confirm SEO, links and final layout in the built site too.

Local Astro refetches published data on requests. A newly added dynamic path may need an Astro restart if its static-path inventory was cached.

## Images: publish before retiring

1. Upload a new Media item; crop/redact it before upload.
2. Select it in content and publish that content.
3. Rebuild/upload Astro and wait for CloudFront invalidation.
4. Retain the old file while deployed pages or recoverable versions may still need it.

In-place production file replacement, crop/focal edits and Media duplication are disabled. Alt text remains editable and needs a site rebuild to change public HTML. Deletion checks structured references and saved Page versions, but cannot see pasted Markdown URLs, older deployed HTML or a concurrent edit after the scan. A permitted deletion is not proof that the file is unused everywhere.

**Uploads are public, even in a draft.** Withholding a client name/logo does not anonymize its screenshot or filename. Get approval or redact before uploading. Preserve local media files alongside database backups.

## Content care

Use one H1 and start Markdown headings at H2. Optional eyebrow text should help the actual heading stand alone for a screen reader, not act as hidden keywords. Keep meaningful alt text and descriptive links. Markdown is sanitized; use supported internal paths, HTTPS and mailto links.

Do not invent client outcomes, prices, dates or approval. Seeded/imported drafts need complete copy and permission before publication. Share images use the existing 1200×630 format. See [Contact form](CONTACT-FORM.md) for mail configuration and [Administrator workflows](PAYLOAD-ADMIN-WORKFLOWS.md) for access/recovery.
