/** One-time, additive upgrade for already seeded databases. Never reruns seed. */
import { getPayload } from 'payload'
import config from './payload.config'
import { initialFooter, initialGallery, initialHeader, initialModules, initialSettingsExtras, initialShowcase } from './initialContent'

const apply = process.env.CMS_BACKFILL_APPLY === '1'
// The release is uploaded manually after this script completes.
const payload = await getPayload({ config })
const admin = await payload.find({collection:'users',limit:1,depth:0})
if (!admin.totalDocs) throw new Error('Create the initial Payload account first.')

function fillMissing<T>(current: T, initial: T): T {
  if (current === undefined || current === null) return initial
  if (Array.isArray(initial)) return (Array.isArray(current) && current.length ? current : initial) as T
  if (typeof initial === 'object' && initial && typeof current === 'object' && current) {
    // CMS documents are JSON objects. Build an indexed dictionary from their
    // own entries: narrowing generic T to object does not give it an index signature.
    const result: Record<string, unknown> = Object.fromEntries(Object.entries(current))
    for (const [key,value] of Object.entries(initial)) result[key] = fillMissing(result[key], value)
    return result as T
  }
  return current // An empty string is an intentional editor choice.
}

function pickFields(source: object, keys: string[]) {
  // Payload's generated interfaces describe named fields, not arbitrary keys.
  // Copy their own entries before selecting just the authored default keys.
  const fields = Object.fromEntries(Object.entries(source))
  return Object.fromEntries(keys.map(key => [key, fields[key]]))
}

const pages = await payload.find({collection:'pages',limit:100,depth:0,overrideAccess:true})
if (pages.hasNextPage) throw new Error('More than 100 pages: review and extend this one-time backfill before running it.')

for (const doc of pages.docs) {
  const defaultModules = initialModules[doc.pathname]
  const modules = defaultModules ? fillMissing(doc.modules, defaultModules) : doc.modules
  const publishLegacy = doc.status === 'published' && doc._status !== 'published'
  const gallery = doc.pathname === '/' && !doc.portfolioGallery?.slides?.length
    ? initialGallery : undefined
  const showcase = doc.pathname === '/work' && !doc.showcase?.length ? initialShowcase : undefined
  const changes = JSON.stringify(modules) !== JSON.stringify(doc.modules) || publishLegacy || Boolean(gallery) || Boolean(showcase)
  if (!changes) continue
  payload.logger.info(`${apply ? 'Update' : 'Would update'} ${doc.pathname}: ${publishLegacy ? 'publish existing record; ' : ''}${gallery ? 'add work gallery; ' : ''}${showcase ? 'add product panels; ' : ''}fill only missing copy`)
  if (apply) await payload.update({collection:'pages',id:doc.id, data:{
    ...(publishLegacy ? {_status:'published' as const} : {}),
    ...(JSON.stringify(modules) !== JSON.stringify(doc.modules) ? {modules} : {}),
    ...(gallery ? {portfolioGallery:gallery} : {}),
    ...(showcase ? {showcase} : {}),
  },draft:false})
}
for (const [slug, initial] of [
  ['header',initialHeader], ['footer',initialFooter], ['site-settings',initialSettingsExtras],
] as const) {
  const doc = await payload.findGlobal({slug,depth:0})
  const merged = fillMissing(doc, initial)
  // Remove API metadata from data submitted to Payload.
  const keys = Object.keys(initial)
  const data = pickFields(merged, keys)
  if (JSON.stringify(data) === JSON.stringify(pickFields(doc, keys))) continue
  payload.logger.info(`${apply ? 'Update' : 'Would update'} global ${slug}: fill only missing fields`)
  if (apply) await payload.updateGlobal({slug,data})
}
payload.logger.info(apply ? 'Editorial backfill complete. Review content in Payload before rebuilding the static site.' : 'Dry run only. Run CMS_BACKFILL_APPLY=1 pnpm backfill:cms to apply.')
