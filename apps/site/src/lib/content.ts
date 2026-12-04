import type { Showcase } from './types';

// Shared copy; the one-time Payload initializer seeds matching page heroes and SEO.
export const services = [
  { slug: 'marketing-sites', title: 'Marketing sites & ongoing support', short: 'Campaign pages, site updates and analytics for marketing teams that need a dependable technical partner.', verb: 'Discuss a site', fit: 'Marketing and sales teams with a launch date, a site to keep current, and no developer on staff.', headline: 'The technical side, handled.', lede: 'Send the content doc, the launch date or the GA4 question. Red Clover turns it into live, tested pages, through one reliable contact.', items: [
    { title: 'Campaign pages', description: 'Landing pages and microsites built to a launch date, with a clear message and one path to action.' },
    { title: 'Content changes, handled', description: 'Send a doc of edits and they go live, checked on mobile. Prefer to edit yourselves? WordPress, or a headless CMS such as Payload, Sanity or Contentful.' },
    { title: 'Data you can use', description: 'GA4 and conversion tracking set up properly, connected to HubSpot or Salesforce, and the numbers pulled when your boss asks for them.' },
    { title: 'Quality at launch', description: 'Speed, accessibility and the mobile experience are reviewed before anything goes live.' },
  ] },
  { slug: 'web-apps', title: 'Web & mobile apps', short: 'Custom web applications, mobile apps and integrations, built around how your business actually works.', verb: 'Discuss an app', fit: 'Teams outgrowing spreadsheets, or holding an app idea that needs a first real version.', headline: 'Ambitious is welcome.', lede: 'Internal tools, customer portals and mobile apps. Requirements will change along the way, and the plan is built to absorb that.', items: [
    { title: 'Find the right shape', description: 'Map the people, data and decisions the app has to support before choosing any tools.' },
    { title: 'Screens that make sense', description: 'Turn complex work into interfaces people understand, in the browser or on iOS and Android with React Native.' },
    { title: 'Connect the pieces', description: 'Integrate Stripe, HubSpot, Salesforce and the other systems that already hold your data.' },
    { title: 'Built to change', description: 'Code, documentation and decisions are organized so the product can keep moving after launch.' },
  ] },
  { slug: 'rescue', title: 'Rescue & overflow', short: 'Stalled builds, brittle code and deadlines that moved closer. A clear diagnosis, and extra hands that start fast.', verb: 'Start a rescue', fit: 'Teams with a project in trouble, and agencies with more work than hands. White-label by default for agency work.', headline: 'Comfortable in the weeds.', lede: 'Inherited a mess, lost a developer, or watched a deadline slip twice? Rescue starts with an honest look, not a rewrite pitch.', items: [
    { title: 'Find the real problem', description: 'Inspect the actual system and separate the symptom from its cause.' },
    { title: 'Fix what matters first', description: 'Put effort where it unblocks the deadline or removes the most risk.' },
    { title: 'Extra hands, quietly', description: 'Overflow and stuck projects for agencies, billed hourly and delivered under your brand. NDAs welcome, and calls with your client under your name are fine.' },
    { title: 'Explain the result', description: 'Leave with a record of what changed, why, and what should happen next.' },
  ] },
  { slug: 'accessibility', title: 'Accessibility & WCAG', short: 'Find barriers, make key journeys usable, and verify the work against an agreed WCAG target.', verb: 'Discuss access', fit: 'Teams improving an existing site or app, and teams that want accessibility in the brief before a new build starts.', headline: 'Access is part of the build.', lede: 'More people should be able to find information, navigate and finish what they came to do. Start with the journeys that matter, then test the work.', items: [
    { title: 'See where people get stuck', description: 'Review navigation, content, forms and error paths with keyboard and screen reader use in mind.' },
    { title: 'Fix the foundations', description: 'Improve semantic HTML, focus order, labels, contrast and interaction patterns in the product itself.' },
    { title: 'Leave evidence behind', description: 'Agree a WCAG 2.2 target, record what was checked, fix findings and retest the changed journeys.' },
  ] },
];

export const accessibilityMethod = {
  eyebrow: 'Accessibility evaluation and remediation',
  heading: 'Check the path, not just the page.',
  lede: 'An automated score is a starting point. The work is in how a person actually gets through the site.',
  items: [
    {title:'Agree the target',description:'Define the pages, journeys and WCAG 2.2 conformance level to assess before claiming results.'},
    {title:'Test with people in mind',description:'Combine automated checks with keyboard use, screen reader checks, zoom and manual review of real tasks.'},
    {title:'Repair and verify',description:'Prioritize barriers, update the implementation, retest, and hand over a plain-language record of findings and remaining work.'},
  ],
};

export const process = [
  { title: 'Brainstorm', description: 'A free, relaxed call to kick ideas around. Bring a problem, a half-formed idea, or nothing at all. Want an estimate? It follows by email the same day.' },
  { title: 'Scope', description: 'Agree the deliverables, assumptions and cost in writing. Most work is billed hourly against an estimate. Fixed quotes are available for tightly defined projects.' },
  { title: 'Build', description: 'Review working software on a staging link. Changes of direction get discussed, not penalized, and dates are treated as commitments.' },
  { title: 'Hand-over', description: 'Leave with your code, documentation and a clear path forward, plus ongoing support if you want it.' },
];

export const accessibilityFeature = {
  eyebrow:'Website and app accessibility',heading:"If someone can't use it, it isn't finished.",
  lede:'People shut out of a key journey cannot buy, apply or get help. Accessibility removes barriers for customers, colleagues and partners.',
  body:'It is inclusion you can show in the work, and a standard clients can ask about. Testing access also exposes unclear content, broken flows and preventable friction for everyone.',
  label:'Explore accessibility services',href:'/services/accessibility',items:[
    {title:'Map the real journeys',description:'Trace navigation, forms and key tasks with keyboard and screen reader checks, including error paths.'},
    {title:'Build to a named WCAG target',description:'Agree a WCAG 2.2 level and make semantics, focus, contrast and labels part of implementation.'},
    {title:'Verify, fix, recheck',description:'Pair automated checks with manual review, document findings and retest the fixes.'},
  ],
};

// Withhold client names in captions until the client and any intermediary agency approve disclosure.
export const screenshots = [
  { src: '/assets/work/astria-properties.webp', width: 562, name: 'Industrial real estate development', alt: 'A glass-fronted industrial building frames the introduction to boutique development projects in British Columbia.' },
  { src: '/assets/work/open-coast-gin.webp', width: 563, name: 'Coastal gin product showcase', alt: 'A tilted gin bottle and a garnished cocktail share a turquoise backdrop beneath the brand headline.' },
  { src: '/assets/work/structurlam.webp', width: 563, name: 'Mass timber project video', alt: 'A play button overlays a view up a timber building, followed by an introduction to mass timber manufacturing.' },
  { src: '/assets/work/orion-construction.webp', width: 562, name: 'Commercial design-build contractor', alt: 'A building photographed at dusk backs the introduction to industrial and commercial construction in the Lower Mainland.' },
  { src: '/assets/work/stalk-and-barrel.webp', width: 562, name: 'Handcrafted Canadian whisky', alt: 'A whisky glass and a bottle sit below the product introduction, with a distillery seal overlapping the photograph.' },
  { src: '/assets/work/creekside-mills.webp', width: 563, name: 'Farmhouse community and home pricing', alt: 'A farmhouse porch backs the country-living introduction and a registration link for home pricing.' },
];

// Product status, stacks, URLs and screenshots still need confirmation.
export const showcases: Showcase[] = [
  { name: 'Honeywait', story: 'Honeywait helps people manage their personal spending. Red Clover designed, built and launched the product.', technicalNotes: [] },
  { name: 'Cloversight', story: 'Cloversight watches websites and apps for unexpected changes and flags them for the sysadmins responsible. Red Clover built the product.', technicalNotes: [] },
];

// SEO defaults for the three service routes when authoring entirely offline.
// Seeded Payload meta fields carry these same values and remain editable.
export const serviceSeo: Record<string, { title: string; description: string }> = {
  'marketing-sites': {
    title: 'Marketing websites, landing pages & GA4 support · Red Clover Software',
    description: 'A dependable technical partner for marketing teams: campaign pages, content updates from your docs, and GA4 tracking set up properly. Based in Nova Scotia, working internationally.',
  },
  'web-apps': {
    title: 'Custom web & mobile app development · Red Clover Software',
    description: 'Internal tools, customer portals and React Native mobile apps built around how your business works. Integrations with the systems you already use. Developer-led, from Nova Scotia.',
  },
  rescue: {
    title: 'Web project rescue & white-label development · Red Clover Software',
    description: 'Stalled build, brittle code or a developer who disappeared? Get an honest diagnosis and extra hands that start fast. White-label overflow work for agencies in Canada and abroad, billed hourly.',
  },
  accessibility: {
    title: 'Website accessibility and WCAG services · Red Clover Software',
    description: 'Accessibility reviews, remediation and inclusive website builds. Keyboard and screen reader checks, manual journey testing and a clear WCAG target.',
  },
};

export const pageTitle = (title: string) => `${title} · Red Clover Software`;
export const dateLabel = (value?: string) => value ? new Intl.DateTimeFormat('en-CA', { year: 'numeric', month: 'long', day: 'numeric', timeZone: 'UTC' }).format(new Date(value)) : '';
