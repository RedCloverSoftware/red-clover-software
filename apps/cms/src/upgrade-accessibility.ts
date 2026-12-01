/** One-time additive editorial upgrade. Dry run by default; no reset or seed. */
import { getPayload, type DataFromCollectionSlug } from 'payload'
import config from './payload.config'
import { initialModules } from './initialContent'

const apply = process.env.CMS_ACCESSIBILITY_APPLY === '1'
const payload = await getPayload({ config })
type Page = DataFromCollectionSlug<'pages'>

async function findPage(pathname: string) {
  const result = await payload.find({
    collection: 'pages', where: { pathname: { equals: pathname } },
    draft: true, depth: 1, limit: 1, overrideAccess: true,
  })
  return result.docs[0]
}

const home = await findPage('/')
if (!home) throw new Error('Home is missing. This upgrade is for an existing seeded CMS; create the Home page first.')
const existingService = await findPage('/services/accessibility')
const modules = home.modules || {}
const feature = modules.accessibility
// A freshly added Payload group can contain an empty array and null fields.
// Those structural defaults are not an editor-authored feature.
const featureHasCopy = [feature?.eyebrow, feature?.heading, feature?.lede, feature?.body, feature?.label, feature?.href]
  .some(value => typeof value === 'string' && Boolean(value.trim())) || Boolean(feature?.items?.length)
const addHomeFeature = !featureHasCopy

// Only the original release's *unchanged* seeded sheet is migrated. An
// editor's uploaded replacement or edited gallery stays exactly as it is.
const gallery = home.portfolioGallery
const slides = gallery?.slides || []
const sheet = gallery?.sheet
const filename = sheet && typeof sheet === 'object' && 'filename' in sheet ? sheet.filename : undefined
const seededNames = ['Real estate site','Craft spirits brand','Building products manufacturer','Construction firm','Craft distillery','Client website']
const switchSeedGallery = gallery?.mode === 'sheet' &&
  filename === 'red-clover-launch-portfolio-sheet.webp' &&
  Number(gallery.offsetPx) === 562.5 && Number(gallery.cropWidthPx) === 563 &&
  slides.length === seededNames.length &&
  slides.every((slide: { name: string }, index: number) => slide.name === seededNames[index])

const homeChanges: Partial<Page> = {}
if (addHomeFeature) homeChanges.modules = {...modules, accessibility: initialModules['/'].accessibility}
if (switchSeedGallery && gallery) homeChanges.portfolioGallery = {...gallery, mode: 'site'}

const work = await findPage('/work')
const workModules = work?.modules || {}
const headingContexts = [
  { key: 'work', before: '01 / Selected websites', after: 'Selected websites' },
  { key: 'products', before: '02 / Independent products', after: 'Independent software products' },
  { key: 'stories', before: '03 / Project stories', after: 'Client project stories' },
] as const
const workFixes: NonNullable<Page['modules']> = {}
for (const { key, before, after } of headingContexts) {
  const module = workModules[key]
  if (module?.eyebrow === before) workFixes[key] = { ...module, eyebrow: after }
}

const footer = await payload.findGlobal({slug:'footer',depth:1,overrideAccess:true})
type FooterColumn = NonNullable<typeof footer.columns>[number]
type FooterLink = NonNullable<FooterColumn['links']>[number]
const columns: FooterColumn[] = footer.columns || []
const originalPaths = ['/services/marketing-sites','/services/web-apps','/services/rescue']
const originalLabels = ['Marketing sites & ongoing support','Web & mobile apps','Rescue & overflow']
const footerIndex = columns.findIndex(column => column.heading === 'What I build' &&
  column.links?.length === originalPaths.length &&
  column.links.every((link: FooterLink, index: number) => link.url === originalPaths[index] && link.label === originalLabels[index]))
const footerChanges = footerIndex < 0 ? undefined : columns.map((column,index) => index === footerIndex
  ? {...column, links:[...column.links!,{url:'/services/accessibility',label:'Accessibility & WCAG'}]}
  : column)

payload.logger.info(`${apply ? 'Applying' : 'Would apply'} accessibility upgrade:`)
payload.logger.info(`Home: ${addHomeFeature ? 'add editable accessibility section' : 'preserve existing accessibility section'}; ${switchSeedGallery ? 'use shipped /assets/work screenshots' : 'preserve current gallery'}`)
payload.logger.info(`Work: ${Object.keys(workFixes).length ? 'remove old numeric heading contexts' : 'preserve edited heading contexts'}`)
payload.logger.info(`Accessibility service: ${existingService ? 'preserve existing page' : 'create published page'}`)
payload.logger.info(`Footer: ${footerChanges ? 'append service link to unedited seeded column' : 'preserve existing links'}`)
if (!apply) {
  payload.logger.info('Dry run only. Run CMS_ACCESSIBILITY_APPLY=1 pnpm upgrade:cms:accessibility to apply.')
  process.exit(0)
}

if (Object.keys(homeChanges).length) {
  // A currently saved Home draft stays a draft. The editor publishes it later.
  const draft = home._status === 'draft'
  await payload.update({collection:'pages',id:home.id,data:homeChanges,draft,overrideAccess:true})
  if (draft) payload.logger.info('Home had a saved draft. Changes were added to that draft; publish it when ready.')
}
if (work && Object.keys(workFixes).length) {
  const draft = work._status === 'draft'
  await payload.update({collection:'pages',id:work.id,data:{modules:{...workModules,...workFixes}},draft,overrideAccess:true})
  if (draft) payload.logger.info('Work had a saved draft. Publish it when ready to update public heading context.')
}
if (!existingService) await payload.create({collection:'pages',overrideAccess:true,data:{
  layoutVersion:1,pathname:'/services/accessibility',title:'Accessibility & WCAG',status:'published',_status:'published',
  eyebrow:'Website accessibility',headline:'Access is part of the build.',
  lede:'More people should be able to find information, navigate and finish what they came to do. Start with the journeys that matter, then test the work.',
  primaryLabel:'Discuss access',primaryHref:'/contact-us',
  metaTitle:'Website accessibility and WCAG services · Red Clover Software',
  metaDescription:'Accessibility reviews, remediation and inclusive website builds. Keyboard and screen reader checks, manual journey testing and a clear WCAG target.',
  modules:initialModules['/services/accessibility'],
}})
if (footerChanges) await payload.updateGlobal({slug:'footer',data:{columns:footerChanges},overrideAccess:true})
payload.logger.info('Upgrade complete. Review the new section and service page in Payload; publish a saved Home draft if applicable.')
