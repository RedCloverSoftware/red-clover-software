// Initial copy for fresh installations and one-time filling of newly added,
// empty fields. Editing remains entirely in Payload after initialization.
import { services } from './services.mjs';
export const initialHeader = {
  brandText: 'Red Clover Software', brandAriaLabel: 'Red Clover Software, home', menuLabel: 'Menu',
  navigation: [
    {url:'/services',label:'Services'}, {url:'/work',label:'Portfolio'},
    {url:'/about-us',label:'Studio'}, {url:'/case-studies',label:'Case Studies'},
  ],
  fastLaneLink: {url:'/small-business',label:'Small business?'},
  contactLink: {url:'/contact-us',label:'Get in touch'}, mobileFastLaneLabel:'Fast lane', mobileContactLabel:'Contact',
};
export const initialFooter = {
  signoff:'Bring the hard one.', invitation:"The first brainstorm is free. Send a few lines and we'll find a time.",
  emailButtonLabel:'Email the studio',brandText:'Red Clover',brandAriaLabel:'Red Clover Software, home',
  columns:[
    {heading:'The studio',links:[{url:'/about-us',label:'About Red Clover'},{url:'/work',label:'Portfolio'},{url:'/case-studies',label:'Case Studies'}]},
    {heading:'What I build',links:[{url:'/services/marketing-sites',label:'Marketing sites & ongoing support'},{url:'/services/web-apps',label:'Web & mobile apps'},{url:'/services/rescue',label:'Rescue & overflow'},{url:'/services/accessibility',label:'Accessibility & WCAG'}]},
    {heading:'Different route',links:[{url:'/small-business',label:'Small business / Fast lane'},{url:'/about-us#agencies',label:'Agency partnerships'}]},
    {heading:'Based on the South Shore',body:'{{location}}\nWorking remotely with teams in Canada and beyond.',showSocialLinks:true},
  ],
  copyrightName:'Red Clover Software',closingLine:'Built in Nova Scotia.',bottomLink:{url:'/contact-us',label:'Contact'},
  linkedinLabel:'LinkedIn',instagramLabel:'Instagram',
};
const processItems = [
  {title:'Brainstorm',description:'A free, relaxed call to kick ideas around. Bring a problem, a half-formed idea, or nothing at all. Want an estimate? It follows by email the same day.'},
  {title:'Scope',description:'Agree the deliverables, assumptions and cost in writing. Most work is billed hourly against an estimate. Fixed quotes are available for tightly defined projects.'},
  {title:'Build',description:'Review working software on a staging link. Changes of direction get discussed, not penalized, and dates are treated as commitments.'},
  {title:'Hand-over',description:'Leave with your code, documentation and a clear path forward, plus ongoing support if you want it.'},
];
export const initialSettingsExtras = {
  process: processItems,
  serviceProcess: {eyebrow:'How it runs',heading:'From brainstorm to hand-over.',lede:'The specific plan depends on the project. These are the stages you can expect.'},
  notFound: {eyebrow:'Error 404',heading:'Nothing here.',lede:'Not even a four-leaf clover. The page may have moved, or the link is off by a character.',items:[{title:'Back to home',href:'/'},{title:'See the work',href:'/work'},{title:'Get in touch',href:'/contact-us'}]},
  articleAside: {blogEyebrow:'Keep the conversation going',blogBody:'Have a technical question or a live project where this matters?',blogEmailLabel:'Email the studio',blogIndexLabel:'All case studies',studyContactLabel:'Discuss a similar build'},
};
export const initialModules = {
  '/': {
    studio:{eyebrow:'The studio',heading:'Small on purpose.',lede:'No account managers or relay chains. The person on your call makes the technical decisions and writes the code, so feedback lands fast and nothing gets lost.',label:'Meet the studio',href:'/about-us',items:[{title:'Point of contact',label:'1'},{title:'Blind hand-offs',label:'0'},{title:'First brainstorm call',label:'$0'}]},
    work:{eyebrow:'Selected work',heading:'The work can speak.',lede:'Real pages from shipped sites, shown the way most visitors meet them: on a phone.',body:'Behind the build',label:'Explore the portfolio',href:'/work'},
    workAside:{eyebrow:'Built for real screens',heading:'Useful beats flashy.',lede:'Different businesses, different jobs to do. On a small screen you can see whether brand, content and function actually hold together.'},
    services:{eyebrow:'How to start',heading:'Choose a way in.',lede:'Three routes for teams, a Fast lane for small businesses. Hosting, analytics and the odd technical job fit too. Just ask.',label:'Agency? See how white-label work runs',href:'/about-us#agencies'},
    fastCard:{eyebrow:'Fast lane',heading:'Small business & online stores',lede:'A site or online store on a monthly plan, with support included.',label:'Take the Fast lane',href:'/small-business'},
    accessibility:{eyebrow:'Website and app accessibility',heading:"If someone can't use it, it isn't finished.",lede:'People shut out of a key journey cannot buy, apply or get help. Accessibility removes barriers for customers, colleagues and partners.',body:'It is inclusion you can show in the work, and a standard clients can ask about. Testing access also exposes unclear content, broken flows and preventable friction for everyone.',label:'Explore accessibility services',href:'/services/accessibility',items:[
      {title:'Map the real journeys',description:'Trace navigation, forms and key tasks with keyboard and screen reader checks, including error paths.'},
      {title:'Build to a named WCAG target',description:'Agree a WCAG 2.2 level and make semantics, focus, contrast and labels part of implementation.'},
      {title:'Verify, fix, recheck',description:'Pair automated checks with manual review, document findings and retest the fixes.'},
    ]},
    process:{eyebrow:'The process',heading:'No mystery in the middle.',lede:'A free brainstorm, a written scope, visible progress and a clean hand-over.'},
    notes:{eyebrow:'Case Studies',heading:'Around the studio.',lede:'A glimpse of the place the work comes from.',label:'Follow on Instagram'},
    ticker:[{label:'Websites'},{label:'Web & mobile apps'},{label:'Rescue & overflow'},{label:'Nova Scotia / everywhere'}],
    heroLinks:[{label:'Email instead',url:'mailto:{{email}}'},{label:'Small business? Take the Fast lane',url:'/small-business'}],
  },
  '/work': {
    work:{eyebrow:'Selected websites',heading:'Portraits of the work.',lede:'Six shipped sites, captured on a phone.',body:'Actual pages, captured at launch. The live sites may have changed since.'},
    products:{eyebrow:'Independent software products',heading:'Built and launched.',lede:'Alongside client work, Red Clover builds its own software. Owning a product end to end keeps the advice on your project grounded.'},
    stories:{eyebrow:'Client project stories',heading:'Behind the build.',lede:'The brief, what was stuck, what changed, and how it was handed over.'},
    closing:{heading:'Have a build in mind?',lede:"Send a link or a few lines of context, and we'll kick it around on a free brainstorm call.",label:'Get in touch',href:'/contact-us'},
  },
  '/about-us': {
    studio:{eyebrow:'How the studio works',heading:'Direct, by design.',lede:'Four habits that keep projects clear, whatever their size.',items:[
      {title:'One point of contact',description:'The person you talk to about the work is the person making the technical decisions.'},
      {title:'Ideas before invoices',description:'The first brainstorm is free and meant to be useful, whether or not we end up working together.'},
      {title:'Show the work',description:'Working previews on a staging link make feedback specific and decisions faster.'},
      {title:'Your accounts, your code',description:'Your domain stays in your name, and hand-over is part of the build, not a surprise at the end.'},
    ]},
    agency:{eyebrow:'Working together',heading:'Agency overflow, handled quietly.',lede:'Red Clover works white-label for agencies: overflow builds, stuck projects and specialist tasks, billed hourly and under NDA if you like.',body:'Your brand stays in front: I can join calls with your client under your name. Past partners include Talk Shop Media.',label:'Discuss partner work',href:'/contact-us'},
    notes:{eyebrow:'From the South Shore',heading:'A little of life here.',lede:'The coast, the seasons and the odd work-in-progress, as seen from the studio.',label:'More on Instagram'},
  },
  '/contact-us': {
    contact:{eyebrow:'The direct line',heading:'Start with an email.',lede:'A link, a paragraph or a half-formed idea is plenty. No deck, brief or budget needed to start.'},
    location:{eyebrow:'Based here / working everywhere',heading:'South Shore, Nova Scotia',lede:'Working remotely with marketing, product and agency teams in Canada and beyond. Atlantic time sits an hour ahead of US Eastern and overlaps European afternoons.'},
    brainstorm:{eyebrow:'Your first step',heading:'A brainstorm, not a pitch.',label:'Email the studio',items:[
      {title:'Free.',description:'No cost and no obligation to hire.'},
      {title:'Bring nothing, or everything.',description:'A link, a rough idea or a full brief all work.'},
      {title:'Leave with something useful.',description:'Ideas and options. If you want a cost estimate, it follows by email the same day.'},
    ]},
  },
  '/small-business': {
    fast:{eyebrow:'The Fast lane',heading:'A simple way through.',lede:'Start with what the site needs to do for your business. Tech talk optional.',items:[
      {title:'Tell me what you need',description:'Email a few lines about your business. We’ll set up a free, no-pressure call to talk it through.'},
      {title:'Agree the plan',description:'You get a short written plan: the pages, what you’ll provide, and what it costs each month.'},
      {title:'Get it live',description:'Check the site on a preview link, give the go-ahead, and it launches. Hosting, maintenance, outage support and content updates are all covered by your plan.'},
    ]},
    essentials:{eyebrow:'Built to keep working',heading:'The essentials matter.',lede:'Customers should understand what you do, and how to reach you, within seconds.',items:[
      {title:'Works on a phone',description:'Most visitors arrive on a phone, so every page is designed and checked there first.'},
      {title:'Changes, handled',description:'New hours, photos or prices? Send an email and it gets done. Updates are included. Unusually complex changes are scoped with you first.'},
      {title:'Ready to be found',description:'Fast pages, clean code and the basics search engines look for. No ranking promises, just solid foundations.'},
      {title:'Yours after year one',description:'After 12 months of your plan, the site is yours, and the domain always was. Keep it hosted on a lighter hosting-only plan, or move it anywhere.'},
    ]},
    closing:{heading:'Ready to talk it through?',lede:'Tell me about your business and your current site, if you have one. Running an online store? Those have their own monthly plan on Shopify or WooCommerce, with ongoing store care included.',label:'Email the studio'},
  },
  '/case-studies': {
    notes:{eyebrow:'Client project stories',heading:'Case Studies',lede:'The brief, what was stuck, what changed, and how it was handed over.'},
    empty:{heading:'More case studies are on the way.',lede:'Have a similar project in mind? Get in touch.',label:'Discuss a project'},
  },
  '/services': { services:{label:'Small business or online store? Take the Fast lane',href:'/small-business'} },
};

for (const service of services) {
  initialModules[`/services/${service.slug}`] = {
    services: {heading:service.title,lede:service.short,label:service.verb},
    details: {eyebrow:'A good fit when',heading:'A focused brief.',lede:service.fit,items:service.items},
    closing: {eyebrow:'Start here',heading:'Bring me the brief.',lede:'A link, a rough idea or a full brief all work. The first brainstorm is free.',label:'Email the studio'},
  };
}

initialModules['/services/accessibility'].details = {
  eyebrow:'Website accessibility review',heading:'Find the barriers before they find your users.',
  lede:'The right starting point depends on what your visitors need to accomplish, not on a single score.',
  items:services.find(service => service.slug === 'accessibility').items,
};
initialModules['/services/accessibility'].method = {
  eyebrow:'Accessibility evaluation and remediation',heading:'Check the path, not just the page.',
  lede:'An automated score is a starting point. The work is in how a person actually gets through the site.',
  items:[
    {title:'Agree the target',description:'Define the pages, journeys and WCAG 2.2 conformance level to assess before claiming results.'},
    {title:'Test with people in mind',description:'Combine automated checks with keyboard use, screen reader checks, zoom and manual review of real tasks.'},
    {title:'Repair and verify',description:'Prioritize barriers, update the implementation, retest, and hand over a plain-language record of findings and remaining work.'},
  ],
};
initialModules['/services/accessibility'].closing = {
  eyebrow:'Discuss an accessibility project',heading:'Make more journeys possible.',
  lede:'Already know the barriers? Send a link. Starting from scratch? We can agree a useful scope and target together.',
  label:'Discuss an accessibility project',href:'/contact-us',
};

export const initialGallery = {mode: 'site'};

export const initialShowcase = [
  {name:'Honeywait',story:'Honeywait helps people manage their personal spending. Red Clover designed, built and launched the product.',technicalNotes:[]},
  {name:'Cloversight',story:'Cloversight watches websites and apps for unexpected changes and flags them for the sysadmins responsible. Red Clover built the product.',technicalNotes:[]},
];
