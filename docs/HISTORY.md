# Historical transitions

Current instructions live in the [documentation index](README.md). This history retains the useful context from earlier sequential handoffs without treating them as instructions to replay.

| Transition | Durable result / remaining reference |
| --- | --- |
| Editorial globals and Page drafts | Header/Footer and editable page metadata; Pages use `_status`. Old editorial backfill is not a normal update step. |
| Accessibility and shipped gallery | Accessibility service/copy, meaningful heading context and shipped screenshots. Custom uploads still require their original files. |
| Ordered sections and publication consolidation | `layoutVersion: 2` makes even an empty sections list authoritative. Posts convert once into Case Studies; old URLs use explicit aliases. [Legacy conversion](SECTION-MODULARITY-RELEASE.md) preserves its guarded procedure. |
| First production transfer | Export/import preserves current saved drafts and remaps media/relationships into an empty target. No routine synchronization to/from production. [First launch](FIRST-LAUNCH.md) owns transfer/recovery details. |
| Separate-stack launch | The old `RedCloverInfraStack` was not adopted. The new launch used `RedCloverWebsiteStack` and a separate Payload hostname. [Hostname](SEPARATE-CMS-HOSTNAME.md), [failed-create](FAILED-CREATE-RECOVERY.md) and [build](CMS-IMAGE-BUILD-RECOVERY.md) runbooks preserve exact safeguards. |
| CloudFront transfer | Saved alias plans, scoped TXT proof and atomic apex/www address changes preserve mail DNS. [Cutover](CLOUDFRONT-CUTOVER.md) and [TXT recovery](ALIAS-TXT-RECOVERY.md) are resumable procedures, not generic cleanup. |
| Application hardening | Closed admin fallback, signed ALB verification, bounded public reads/contact, raster-only uploads, non-root runtime and no outbound deploy hook. [Security decisions](SECURITY-REVIEW.md) records limits. |
| Admin workflows | Stable URLs, draft duplicates, authenticated preview media, full sign-out, separate recovery mail and publish-before-retire image policy. [Administrator workflows](PAYLOAD-ADMIN-WORKFLOWS.md) owns current behavior. |

The old scripts `backfill:cms` and `upgrade:cms:accessibility` remain for specifically diagnosed older databases, not onboarding or routine releases. The ordered-section import supersedes their normal upgrade path. Inspect existing data and a dry run before choosing any historical transformation.

The original portfolio sheet is shipped at `apps/cms/src/seed-media/portfolio-source.webp`; [First launch](FIRST-LAUNCH.md) describes non-overwriting recovery of its known seeded filename. This does not recover a custom replacement or other missing upload.

Earlier logs/notes are evidence of those particular runs only. They do not establish today's image, applied migrations, account settings or email delivery. New handoffs should record a compact change summary and explicit verification limits, rather than append another competing “latest” operational guide.
