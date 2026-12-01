/** In-place staging upgrade. Read-only planning by default; never reseeds content. */
import { mkdirSync, writeFileSync } from 'node:fs'
import path from 'node:path'
import { fileURLToPath } from 'node:url'
import { getPayload, type RequiredDataFromCollectionSlug } from 'payload'
import config from './payload.config'
import { initialModules } from './initialContent'
import { services } from './initialServices'
import { renameFieldNotes, resolvePageSections, resolveLegacyPostSections, resolveStudySections, unifyStudyListings } from '../../../packages/content/page-sections.mjs'

type Doc = Record<string, any>
type Collection = 'pages' | 'posts' | 'case-studies'
type PageCreate = RequiredDataFromCollectionSlug<'pages'>
type StudyCreate = RequiredDataFromCollectionSlug<'case-studies'>
const apply = process.env.CMS_STAGING_APPLY === '1'
// Publish the static site separately, after the controlled content import.
const payload = await getPayload({ config })

async function all(collection: Collection, draft = false): Promise<Doc[]> {
  const docs: Doc[] = []
  let page = 1
  for (;;) {
    const result = await payload.find({ collection, draft, depth: 0, limit: 100, page, overrideAccess: true, sort: 'id' })
    docs.push(...result.docs)
    if (!result.hasNextPage || !result.nextPage) return docs
    page = result.nextPage
  }
}
const [pages, latestPages, posts, studies, header, footer, settings] = await Promise.all([
  all('pages'), all('pages', true), all('posts'), all('case-studies'),
  payload.findGlobal({ slug: 'header', depth: 0, overrideAccess: true }),
  payload.findGlobal({ slug: 'footer', depth: 0, overrideAccess: true }),
  payload.findGlobal({ slug: 'site-settings', depth: 0, overrideAccess: true }),
])
const draftsByID = new Map(latestPages.map(doc => [String(doc.id), doc]))
const canonicalExists = [...pages, ...latestPages].some(doc => doc.pathname === '/case-studies')
const blogExists = [...pages, ...latestPages].some(doc => doc.pathname === '/blog')
const renameBlog = !canonicalExists && blogExists

// New block/array rows must receive new IDs. In particular, shared Site
// Settings process rows are copied into several Pages, whose steps.items all
// share one Postgres table. Reusing those row IDs would collide across pages.
// Reads use depth:0, so upload relationships are scalar IDs. Keep the explicit
// relationship fields intact as well, including any populated objects, rather
// than treating a referenced media/document ID as an editorial row ID.
const layoutRelationshipFields = new Set(['image', 'photo', 'sheet', 'leadImage', 'shareImage', 'clientLogo', 'heroImage', 'page'])
function freshLayoutRows<T>(value: T, isArrayRow = false): T {
  if (Array.isArray(value)) return value.map(item => freshLayoutRows(item, true)) as T
  if (!value || typeof value !== 'object') return value
  if ('relationTo' in value) return value
  return Object.fromEntries(Object.entries(value)
    .filter(([key]) => !(isArrayRow && key === 'id'))
    .map(([key, item]) => [key, layoutRelationshipFields.has(key) ? item : freshLayoutRows(item)])) as T
}

function migratePage(source: Doc): Doc {
  const next = renameFieldNotes(source)
  if (source.layoutVersion !== 2) {
    next.sections = freshLayoutRows(resolvePageSections(source, settings))
    next.layoutVersion = 2
    if (source.pathname === '/') next.heroLinks = freshLayoutRows(source.heroLinks?.length ? source.heroLinks : source.modules?.heroLinks || initialModules['/'].heroLinks)
    if (source.pathname?.startsWith('/services/')) {
      const card = source.modules?.services || initialModules[source.pathname]?.services || {}
      next.serviceCard = {
        ...source.serviceCard,
        heading: source.serviceCard?.heading || card.heading || source.title,
        description: source.serviceCard?.description || card.lede || source.lede,
        label: source.serviceCard?.label || card.label || 'Explore the service',
        hidden: source.serviceCard?.hidden ?? false,
        order: source.serviceCard?.order || Math.max(0, services.findIndex(service => source.pathname === `/services/${service.slug}`) + 1),
      }
    }
  }
  next.sections = unifyStudyListings(next.sections || [])
  // A separately authored canonical page wins; keep the old record and its ID.
  next.pathname = source.pathname === '/blog' && renameBlog ? '/case-studies' : source.pathname
  if (source.pathname === '/blog' || source.pathname === '/case-studies') {
    if (source.headline === 'What I am noticing.') next.headline = 'Behind the build.'
    if (source.lede === 'Short technical notes for people making marketing, product and sales decisions: what changed, who it affects, and what to do about it.') next.lede = 'The brief, the obstacles, and the decisions behind shipped work.'
    if (source.metaTitle === 'Field notes: web development for marketing & product teams · Red Clover Software') next.metaTitle = 'Case Studies · Red Clover Software'
    if (source.metaDescription === 'Short, sourced notes on web technology changes, written for the people making marketing, product and sales decisions.') next.metaDescription = 'Project case studies from Red Clover Software: the brief, what changed, and the hand-over.'
  }
  return next
}
function migrateStudy(source: Doc): Doc {
  const next = renameFieldNotes(source)
  if (source.layoutVersion !== 2) {
    next.sections = freshLayoutRows(renameFieldNotes(resolveStudySections(source, settings)))
    next.layoutVersion = 2
  }
  next.sections = unifyStudyListings(next.sections || [])
  return next
}
const ignored = new Set(['id', 'createdAt', 'updatedAt', 'globalType'])
const writable = (doc: Doc) => Object.fromEntries(Object.entries(doc).filter(([key]) => !ignored.has(key)))
function patch(before: Doc, after: Doc): Doc {
  return Object.fromEntries(Object.entries(writable(after)).filter(([key, value]) => JSON.stringify(before[key]) !== JSON.stringify(value)))
}
type PagePlan = { before: Doc; after: Doc; patch: Doc; savedDraft?: Doc; migratedDraft?: Doc; draftPatch?: Doc }
const pagePlans: PagePlan[] = pages.map(before => {
  const after = migratePage(before)
  const latest = draftsByID.get(String(before.id))
  const savedDraft = latest?._status === 'draft' ? latest : undefined
  const migratedDraft = savedDraft ? migratePage(savedDraft) : undefined
  return { before, after, patch: before._status === 'published' ? patch(before, after) : {}, savedDraft, migratedDraft, draftPatch: savedDraft && migratedDraft ? patch(savedDraft, migratedDraft) : undefined }
}).filter(plan => Object.keys(plan.patch).length || Object.keys(plan.draftPatch || {}).length)
const studyPlans = studies.map(before => ({ before, changes: patch(before, migrateStudy(before)) })).filter(plan => Object.keys(plan.changes).length)

// Copy the discontinued collection once, then retain its source records behind
// denied API access. The archive marker prevents a later rerun from recreating
// a converted case study the editor intentionally deleted.
const importedByID = new Map(studies.filter(study => study.legacyPostId).map(study => [String(study.legacyPostId), study]))
const usedSlugs = new Set(studies.map(study => String(study.slug)))
const usedAliases = new Set(studies.map(study => study.legacyPostSlug).filter(Boolean))
const postPlans: { source: Doc; existing?: Doc; data?: StudyCreate }[] = []
for (const source of posts) {
  if (source.caseStudyMigratedAt) {
    if (!studies.some(study => String(study.id) === source.caseStudyTargetId)) payload.logger.info(`Legacy post ${source.id} was already converted; its removed case study will not be recreated.`)
    continue
  }
  const existing = importedByID.get(String(source.id))
  if (existing) { postPlans.push({ source, existing }); continue }
  if (usedAliases.has(source.slug)) throw new Error(`Legacy /blog/${source.slug} already belongs to another case study. Resolve the alias before importing; no content has been written.`)
  const base = String(source.slug)
  let slug = base
  let suffix = 1
  while (usedSlugs.has(slug)) {
    slug = `${base}-post-${source.id}${suffix === 1 ? '' : `-${suffix}`}`
    suffix += 1
  }
  usedSlugs.add(slug)
  usedAliases.add(source.slug)
  const data: StudyCreate = {
    title: source.title, slug, summary: source.excerpt,
    status: source.status === 'published' ? 'published' : 'draft',
    publishedAt: source.publishedAt || source.createdAt,
    showHero: source.showHero !== false, showFacts: false, showMeta: source.showMeta !== false,
    authorName: source.authorName, topic: source.topic,
    leadImage: source.heroImage, shareImage: source.shareImage,
    metaTitle: source.metaTitle, metaDescription: source.metaDescription,
    layoutVersion: 2,
    // The shared read contract omits CMS IDs/required block fields. This legacy
    // resolver produces CMS rows; Payload validates them when they are created.
    sections: freshLayoutRows(renameFieldNotes(resolveLegacyPostSections(source, settings))) as StudyCreate['sections'],
    legacyPostId: String(source.id), legacyPostSlug: source.slug,
  }
  postPlans.push({ source, data: renameFieldNotes(data) })
}
const globalPlans = [
  { slug: 'header' as const, before: header }, { slug: 'footer' as const, before: footer }, { slug: 'site-settings' as const, before: settings },
].map(({ slug, before }) => ({ slug, changes: patch(before, renameFieldNotes(before)) })).filter(plan => Object.keys(plan.changes).length)
const createListing = !canonicalExists && !blogExists
const listing: PageCreate = { pathname: '/case-studies', title: 'Case Studies', eyebrow: 'Case Studies', headline: 'Behind the build.', lede: 'The brief, the obstacles, and the decisions behind shipped work.', metaTitle: 'Case Studies · Red Clover Software', metaDescription: 'Project case studies from Red Clover Software: the brief, what changed, and the hand-over.', status: 'published', _status: 'published', layoutVersion: 2, sections: freshLayoutRows(resolvePageSections({ pathname: '/case-studies' }, settings)) as PageCreate['sections'] }

payload.logger.info(`${apply ? 'Applying' : 'Planning'} in-place section upgrade; no content collection is reset.`)
for (const plan of pagePlans) payload.logger.info(`Page ${plan.before.id} ${plan.before.pathname}: ${Object.keys(plan.patch).length ? 'published layout/copy' : 'published version unchanged'}${plan.savedDraft ? '; saved draft preserved and transformed separately' : ''}`)
for (const plan of studyPlans) payload.logger.info(`Case Study ${plan.before.id} ${plan.before.slug}: modular body; publication status retained (${plan.before.status})`)
for (const plan of postPlans) payload.logger.info(`Legacy post ${plan.source.id}: ${plan.existing ? 'record existing conversion' : `copy to Case Studies /work/${plan.data!.slug}`} (${plan.source.status}); retain /blog/${plan.source.slug} as a redirect.`)
for (const plan of globalPlans) payload.logger.info(`Global ${plan.slug}: rename editorial labels / listing links only`)
if (createListing) payload.logger.info('Create the missing Case Studies listing page.')
if (canonicalExists && blogExists) payload.logger.info('Both /blog and /case-studies Page records exist. Preserve both IDs; /blog is a redirect route and /case-studies owns the visible listing.')
if (!pagePlans.length && !studyPlans.length && !postPlans.length && !globalPlans.length && !createListing) payload.logger.info('Already current. Nothing to write.')
if (!apply) {
  payload.logger.info('Dry run only. To apply: CMS_STAGING_APPLY=1 pnpm import:cms:staging')
  process.exit(0)
}
if (!pagePlans.length && !studyPlans.length && !postPlans.length && !globalPlans.length && !createListing) process.exit(0)

// Includes exact before-images of both published records and latest saved
// drafts. Upload files, media IDs, users and admin delivery settings are not changed.
const projectRoot = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..')
const backupDirectory = path.resolve(process.env.CMS_STAGING_BACKUP_DIR || path.join(projectRoot, '.local', 'staging-backups'))
mkdirSync(backupDirectory, { recursive: true, mode: 0o700 })
const backupPath = path.join(backupDirectory, `before-modular-upgrade-${new Date().toISOString().replace(/[:.]/g, '-')}.json`)
writeFileSync(backupPath, JSON.stringify({ format: 1, createdAt: new Date().toISOString(), pages, latestPages, posts, caseStudies: studies, globals: { header, footer, siteSettings: settings } }, null, 2), { flag: 'wx', mode: 0o600 })
payload.logger.info(`Wrote before-image backup: ${backupPath}`)
const transactionID = await payload.db.beginTransaction()
if (!transactionID) throw new Error('PostgreSQL did not start a transaction. No content was changed.')
try {
  const req = { transactionID }
  for (const plan of pagePlans) {
    const changedPublished = Object.keys(plan.patch).length > 0
    if (changedPublished) await payload.update({ collection: 'pages', id: plan.before.id, data: plan.patch, draft: false, overrideAccess: true, req })
    if (plan.savedDraft && plan.migratedDraft && (changedPublished || Object.keys(plan.draftPatch || {}).length)) {
      // A published update creates a newer version. Re-save the COMPLETE backed
      // up draft afterwards so its unpublished changes are not overwritten by
      // the published version, and it remains the latest editor version.
      await payload.update({ collection: 'pages', id: plan.before.id, data: { ...writable(plan.migratedDraft), _status: 'draft' }, draft: true, overrideAccess: true, req })
    }
  }
  for (const plan of studyPlans) await payload.update({ collection: 'case-studies', id: plan.before.id, data: plan.changes, overrideAccess: true, req })
  for (const plan of postPlans) {
    const target = plan.existing || await payload.create({ collection: 'case-studies', data: plan.data!, overrideAccess: true, req })
    await payload.update({ collection: 'posts', id: plan.source.id, data: { caseStudyMigratedAt: new Date().toISOString(), caseStudyTargetId: String(target.id) }, overrideAccess: true, req })
  }
  for (const plan of globalPlans) await payload.updateGlobal({ slug: plan.slug, data: plan.changes, overrideAccess: true, req })
  if (createListing) await payload.create({ collection: 'pages', data: listing, overrideAccess: true, req })
  await payload.db.commitTransaction(transactionID)
} catch (error) {
  await payload.db.rollbackTransaction(transactionID)
  payload.logger.error('Upgrade rolled back. The before-image backup remains available.')
  throw error
}
payload.logger.info('Upgrade committed. Existing Page and Case Study IDs, uploaded media, publication states and saved Page drafts were preserved. Converted legacy posts have new Case Study IDs; their original records remain archived. Configure Contact Settings in Payload before enabling email delivery. Refresh the local Astro page; deployed static sites still require a rebuild.')
