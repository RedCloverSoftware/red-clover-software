/**
 * One-time copydeck initializer. Run only after the first admin is created and
 * before adding any editorial content. It refuses populated collections and
 * commits the new records as a single PostgreSQL transaction.
 *
 * Run via `pnpm seed:cms` at the monorepo root. Payload's CLI loads .env.
 */
import { getPayload, type RequiredDataFromCollectionSlug } from 'payload'
import config from './payload.config'
import { initialFooter, initialGallery, initialHeader, initialModules, initialSettingsExtras, initialShowcase } from './initialContent'
import { resolvePageSections } from '../../../packages/content/page-sections.mjs'

type PageCreate = RequiredDataFromCollectionSlug<'pages'>
type StudyCreate = RequiredDataFromCollectionSlug<'case-studies'>

const email = 'frontdesk@redcloversoftware.ca'
const page = (
  pathname: string,
  title: string,
  headline: string,
  lede: string,
  metaTitle: string,
  metaDescription: string,
  extra: Record<string, string> = {},
) => ({ pathname, title, status: 'published' as const, _status: 'published' as const, headline, lede, metaTitle, metaDescription, ...extra })

// Initial authored routes. Their complete body layouts are seeded as ordered
// blocks; all subsequent section editing happens in Payload.
const pages = [
  page('/', 'Home', 'Precision software.', 'Websites, web and mobile apps, and project rescue for marketing teams and agencies. It starts with a free brainstorm call. No pitch, just ideas.',
    'Red Clover Software · Web development studio in Nova Scotia',
    "Websites, web and mobile apps, and project rescue for marketing teams and agencies. Developer-led, based on Nova Scotia's South Shore and working worldwide. Start with a free brainstorm call.",
    { eyebrow: 'Developer-led studio · South Shore, Nova Scotia', primaryLabel: 'Start a free brainstorm', primaryHref: '/contact-us' }),
  page('/services', 'Services', 'A way through the work.',
    "Pick the route closest to your problem. Smaller jobs fit too, from hosting to GA4 reports. Not sure where you land? That's what the free brainstorm is for.",
    'Web development services · Red Clover Software',
    'Marketing sites and ongoing support, web and mobile apps, and rescue and overflow work. Plus a Fast lane for small businesses. Find the route that fits your project.'),
  page('/services/marketing-sites', 'Marketing sites & ongoing support', 'The technical side, handled.',
    'Send the content doc, the launch date or the GA4 question. Red Clover turns it into live, tested pages, through one reliable contact.',
    'Marketing websites, landing pages & GA4 support · Red Clover Software',
    'A dependable technical partner for marketing teams: campaign pages, content updates from your docs, and GA4 tracking set up properly. Based in Nova Scotia, working internationally.'),
  page('/services/web-apps', 'Web & mobile apps', 'Ambitious is welcome.',
    'Internal tools, customer portals and mobile apps. Requirements will change along the way, and the plan is built to absorb that.',
    'Custom web & mobile app development · Red Clover Software',
    'Internal tools, customer portals and React Native mobile apps built around how your business works. Integrations with the systems you already use. Developer-led, from Nova Scotia.'),
  page('/services/rescue', 'Rescue & overflow', 'Comfortable in the weeds.',
    'Inherited a mess, lost a developer, or watched a deadline slip twice? Rescue starts with an honest look, not a rewrite pitch.',
    'Web project rescue & white-label development · Red Clover Software',
    'Stalled build, brittle code or a developer who disappeared? Get an honest diagnosis and extra hands that start fast. White-label overflow work for agencies in Canada and abroad, billed hourly.'),
  page('/services/accessibility', 'Accessibility & WCAG', 'Access is part of the build.',
    'More people should be able to find information, navigate and finish what they came to do. Start with the journeys that matter, then test the work.',
    'Website accessibility and WCAG services · Red Clover Software',
    'Accessibility reviews, remediation and inclusive website builds. Keyboard and screen reader checks, manual journey testing and a clear WCAG target.',
    {eyebrow:'Website accessibility',primaryLabel:'Discuss access',primaryHref:'/contact-us'}),
  page('/small-business', 'Fast lane', 'Your website, sorted.',
    'A clear, fast site or online store for your business, on a monthly plan instead of a big upfront bill.',
    'Small business websites & online stores in Nova Scotia · Red Clover Software',
    'A fast, phone-friendly website or online store on a monthly plan, with no big upfront bill. The site is yours after 12 months. Plain answers from a South Shore studio.'),
  page('/about-us', 'About the studio', 'Built on the South Shore.',
    'Red Clover Software is a developer-led web studio in Nova Scotia. You work directly with the person building your project, from the first brainstorm to hand-over.',
    'About the studio · Red Clover Software',
    "A developer-led web studio on Nova Scotia's South Shore. Work directly with the person building your project, from first brainstorm to hand-over. White-label partner for agencies.",
    { eyebrow: 'The studio' }),
  page('/work', 'Portfolio', 'Work built to be used.',
    'Pages from shipped client websites, plus two software products Red Clover built.',
    'Portfolio: websites and software products · Red Clover Software',
    'Mobile captures from shipped client websites, and two software products built by Red Clover Software in Nova Scotia.',
    { eyebrow: 'Portfolio' }),
  page('/contact-us', 'Contact', 'Bring the hard one.',
    "Or the easy one. Send a few lines about your project, your timing or what's stuck, and we'll set up a free brainstorm call.",
    'Contact · Red Clover Software',
    'Email frontdesk@redcloversoftware.ca with a few lines about your project and set up a free, no-pressure brainstorm call. Based on the South Shore of Nova Scotia.',
    { eyebrow: 'Contact' }),
  page('/case-studies', 'Case Studies', 'Behind the build.',
    'The brief, the obstacles, and the decisions behind shipped work.',
    'Case Studies · Red Clover Software',
    'Project case studies from Red Clover Software: the brief, what changed, and the hand-over.',
    { eyebrow: 'Case Studies' }),
]

const contactBrainstorm = {
  blockType: 'features' as const,
  heading: 'A brainstorm, not a pitch.',
  items: [
    { title: 'Free.', description: 'No cost and no obligation to hire.' },
    { title: 'Bring nothing, or everything.', description: 'A link, a rough idea or a full brief all work.' },
    { title: 'Leave with something useful.', description: 'Ideas and options. If you want a cost estimate, it follows by email the same day.' },
  ],
}

// A single draft case study is the only publication starter.
const caseStudy: StudyCreate = {
  slug: 'stuck-service-worker-relaunch',
  title: 'The new website nobody could see',
  status: 'draft' as const,
  publishedAt: new Date().toISOString(),
  nameWithheld: true,
  sector: 'Automotive retail',
  summary: 'An automotive dealer launched a new website, but returning visitors kept getting the old one. The problem lived in their browsers, not on the server.',
  facts: { scope: 'Diagnosis and fix', stack: 'Service workers · Browser caching' },
  brief: 'The dealer had just launched a new website. First-time visitors saw it. Anyone who had visited the old site kept landing on the old version.',
  stuck: "The old site had installed a service worker: a small script that lives in each visitor's browser and can serve pages from its own cache. It kept serving the old pages, and changes on the server couldn't reach it directly.",
  changed: 'Editorial draft only. Confirm the exact remediation, who commissioned the work, and the technical account before publishing.',
  metricsNote: "Results belong to the client and aren't published here.",
  metaTitle: 'Fixing a stuck service worker after a website relaunch · Red Clover Software',
  metaDescription: "After a relaunch, an automotive dealer's returning visitors kept seeing the old site. Here's how the stuck service worker was traced and cleared.",
}

async function seed() {
  const payload = await getPayload({ config })
  const admin = await payload.find({ collection: 'users', limit: 1, depth: 0 })
  if (!admin.totalDocs) throw new Error('Create the initial Payload admin account before running this initializer.')

  // Protect manually authored CMS content, including drafts and media. No
  // upsert, merge, delete or implicit replacement is attempted.
  for (const collection of ['pages', 'posts', 'case-studies', 'media'] as const) {
    const existing = await payload.find({ collection, limit: 1, depth: 0 })
    if (existing.totalDocs) throw new Error(`Refusing to seed: ${collection} already has ${existing.totalDocs} record(s). The initializer is for an empty CMS only.`)
  }
  const settings = await payload.findGlobal({ slug: 'site-settings', depth: 0 })
  const header = await payload.findGlobal({ slug: 'header', depth: 0 })
  const footer = await payload.findGlobal({ slug: 'footer', depth: 0 })
  if (
    (settings.contactEmail && !['hello@redcloversoftware.ca', email].includes(settings.contactEmail)) ||
    settings.instagramUrl || settings.linkedinUrl || settings.bookingStatus || settings.fieldNotes?.length ||
    settings.process?.length || settings.notFound?.items?.length || settings.articleAside?.blogBody ||
    header.navigation?.length || footer.columns?.length ||
    (header.brandText && header.brandText !== 'Red Clover Software') ||
    (footer.signoff && footer.signoff !== 'Bring the hard one.')
  ) throw new Error('Refusing to replace customized Globals. This initializer is for a fresh CMS.')

  const transactionID = await payload.db.beginTransaction()
  if (!transactionID) throw new Error('PostgreSQL did not start the seed transaction.')
  try {
    const req = { transactionID }
    for (const data of pages) {
      const legacy = { ...data, modules: initialModules[data.pathname],
        ...(data.pathname === '/' ? { portfolioGallery: initialGallery } : {}),
        ...(data.pathname === '/work' ? { showcase: initialShowcase } : {}),
        ...(data.pathname === '/contact-us' ? { sections: [contactBrainstorm] } : {}) }
      const card = initialModules[data.pathname]?.services
      const content: PageCreate = {
        ...legacy, layoutVersion: 2,
        // Shared sections describe public read data; Payload checks the full
        // CMS block schema when saving these authored seed rows.
        sections: resolvePageSections(legacy, initialSettingsExtras) as PageCreate['sections'],
        ...(data.pathname === '/' ? { heroLinks: initialModules['/'].heroLinks } : {}),
        ...(data.pathname.startsWith('/services/') ? { serviceCard: { heading: card?.heading || data.title, description: card?.lede || data.lede, label: card?.label, hidden: false, order: pages.indexOf(data) } } : {}),
      }
      await payload.create({ collection: 'pages', data: content, req })
    }
    await payload.create({ collection: 'case-studies', data: caseStudy, req })
    await payload.updateGlobal({ slug: 'header', data: initialHeader, req })
    await payload.updateGlobal({ slug: 'footer', data: initialFooter, req })
    await payload.updateGlobal({ slug: 'site-settings', data: { contactEmail: email, location: 'South Shore, Nova Scotia', ...initialSettingsExtras }, req })
    await payload.db.commitTransaction(transactionID)
  } catch (error) {
    await payload.db.rollbackTransaction(transactionID)
    throw error
  }
  payload.logger.info('Initialized pages, editorial globals, the mobile work gallery, one draft case study. Edit in Payload from here; do not rerun.')
}

await seed()
