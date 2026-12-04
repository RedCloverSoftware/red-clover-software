import { marked } from 'marked';
import { createWorkCarousel } from '../lib/workCarousel';
import type { CaseStudy, Media, Module, Page, Section, Settings } from '../lib/types';
import { galleryPresentation } from '../lib/gallery';
import type { WorkSlide } from '../lib/gallery';
import { emailCalloutAddress, safeHref } from '../lib/navigation';
import { safeImageUrl, safeMarkdownUrl, setPublicImageSource } from '../lib/contentUrls';
import { headingContext } from '../lib/headings';
import { expandTokens } from '../lib/contentTokens';
import { resolvePageSections } from '../../../../packages/content/page-sections.mjs';
import styles from '../components/ContentSections.module.css';
import home from '../pages/Home.module.css';
import core from '../pages/Core.module.css';
import notesStyles from '../components/StudioNotes.module.css';
import contactStyles from '../components/ContactForm.module.css';
import './live.css';
import { previewMedia } from './media';

type Context = { cmsUrl: string; settings: Settings; pages: Page[]; studies: CaseStudy[]; failed: string[] };

// Only the editor iframe loads this module. Public reads never request drafts;
// unpublished form data arrives through Payload's origin-checked subscription.
function editorOrigin(configured: string): string {
  const canonical = new URL(configured);
  if (!document.referrer) return canonical.origin;
  const editor = new URL(document.referrer);
  if (editor.origin === canonical.origin) return editor.origin;
  const loopback = (host: string) => host === 'localhost' || host === '127.0.0.1';
  return canonical.protocol === 'http:' && editor.protocol === 'http:' && loopback(canonical.hostname) && loopback(editor.hostname) && canonical.port === editor.port
    ? editor.origin : canonical.origin;
}

async function request<T>(origin: string, path: string, params: Record<string, string> = {}): Promise<T> {
  const url = new URL(path, origin);
  for (const [key, value] of Object.entries(params)) url.searchParams.set(key, value);
  const response = await fetch(url, { credentials: 'omit', cache: 'no-store', headers: { Accept: 'application/json' }, signal: AbortSignal.timeout(8000) });
  if (!response.ok) throw new Error(`Preview could not read ${path} (${response.status}).`);
  return response.json() as Promise<T>;
}

async function collection<T>(origin: string, name: string, statusField = 'status'): Promise<T[]> {
  const docs: T[] = [];
  for (let page = 1; ; page++) {
    const result = await request<{ docs: T[]; hasNextPage: boolean }>(origin, `/api/${name}`, {
      limit: '100', page: String(page), depth: '1', [`where[${statusField}][equals]`]: 'published',
      sort: name === 'pages' ? 'pathname,id' : '-publishedAt,-id',
    });
    docs.push(...result.docs);
    if (!result.hasNextPage) return docs;
  }
}

export async function startPreview(configuredUrl: string) {
  const cmsUrl = editorOrigin(configuredUrl);
  const { subscribe, unsubscribe, ready } = await import('@payloadcms/live-preview');
  const failed: string[] = [];
  async function optional<T>(name: string, get: () => Promise<T>, fallback: T): Promise<T> {
    try { return await get(); }
    catch (error) { failed.push(name); console.warn(error); return fallback; }
  }
  const [pages, settings, studies] = await Promise.all([
    optional('pages', () => collection<Page>(cmsUrl, 'pages', '_status'), []),
    optional('site settings', () => request<Settings>(cmsUrl, '/api/globals/site-settings', { depth: '1' }), { contactEmail: '', location: '' }),
    optional('case studies', () => collection<CaseStudy>(cmsUrl, 'case-studies'), []),
  ]);
  const context: Context = { cmsUrl, pages, settings, studies, failed };
  const pathname = new URLSearchParams(location.search).get('pathname') || location.pathname;
  const initialData = pages.find(page => page.pathname === pathname) || {} as Page;
  const images = previewMedia(cmsUrl);
  let latest: Page | undefined;
  let revision = 0;
  let processing = false;
  let closed = false;
  // Keep one in-flight image resolution and the newest draft only. Slow image
  // reads must neither race a newer edit nor launch a request per keystroke.
  async function updatePreview() {
    if (processing) return;
    processing = true;
    try {
      while (latest && !closed) {
        const page = latest; latest = undefined;
        const current = revision;
        try {
          const populated = await images.populate(page);
          if (current === revision && !closed) render(populated, context);
        } catch {
          if (current === revision && !closed) render(page, { ...context, failed: [...context.failed, 'selected images (save the draft, check the CMS session, then reload Preview)'] });
        }
      }
    } finally { processing = false; }
  }
  const subscription = subscribe({ serverURL: cmsUrl, initialData, depth: 0, callback: (page: Page) => {
    latest = page; revision++; void updatePreview();
  } });
  ready({ serverURL: cmsUrl });
  window.addEventListener('pagehide', () => { closed = true; images.close(); unsubscribe(subscription); }, { once: true });
}


function el<K extends keyof HTMLElementTagNameMap>(tag: K, className?: string, text?: string | null) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text != null) node.textContent = text;
  return node;
}

function tokens(value: string | null | undefined, settings: Settings) {
  return expandTokens(value, settings);
}

function action(label: string | undefined, value: string | undefined, settings: Settings, button = false) {
  const url = safeHref(tokens(value, settings));
  if (!url || !label) return undefined;
  const link = el('a', button ? 'rc-button' : 'rc-arrowlink'); link.href = url;
  const arrow = el('span', undefined, '→'); arrow.setAttribute('aria-hidden', 'true'); link.append(el('span', undefined, label), ' ', arrow);
  return link;
}

function mediaUrl(media: Media | null | undefined, cmsUrl: string): string | undefined {
  return safeImageUrl(media && typeof media === 'object' ? media.url : undefined, cmsUrl);
}

// Parse Markdown in an inert template, then copy only approved tags/attributes.
// Never place draft HTML directly into the live document or bundle Node's HTML
// sanitizer into the browser. This follows the public renderer's URL schemes.
function markdown(body: string | null | undefined): DocumentFragment {
  const template = document.createElement('template');
  template.innerHTML = String(marked.parse(body || '', { gfm: true, breaks: true, async: false }));
  const allowed = new Set(['p','br','hr','blockquote','ul','ol','li','strong','em','b','i','u','s','del','code','pre','a','img','h1','h2','h3','h4','h5','h6','table','thead','tbody','tfoot','tr','th','td','caption','dl','dt','dd','div','span','sup','sub']);
  const discard = new Set(['script','style','iframe','object','embed','svg','math','template']);
  function copy(source: Node, target: Node) {
    if (source.nodeType === Node.TEXT_NODE) { target.appendChild(document.createTextNode(source.textContent || '')); return; }
    if (!(source instanceof Element)) return;
    const tag = source.tagName.toLowerCase(); if (discard.has(tag)) return;
    const output = allowed.has(tag) ? document.createElement(tag === 'h1' ? 'h2' : tag) : document.createDocumentFragment();
    if (output instanceof Element) {
      if (source.hasAttribute('title')) output.setAttribute('title', source.getAttribute('title')!);
      const attr = tag === 'a' ? 'href' : tag === 'img' ? 'src' : undefined;
      if (attr) { const raw = source.getAttribute(attr); const safe = raw && (tag === 'img' ? safeImageUrl(raw) : safeMarkdownUrl(raw)); if (safe) { if (output instanceof HTMLImageElement) setPublicImageSource(output, safe); else output.setAttribute(attr, safe); } }
      if (tag === 'img') { output.setAttribute('alt', source.getAttribute('alt') || ''); output.setAttribute('loading','lazy'); for (const key of ['width','height']) if (/^\d+$/.test(source.getAttribute(key) || '')) output.setAttribute(key, source.getAttribute(key)!); }
      if (tag === 'a' && source.getAttribute('target') === '_blank') { output.setAttribute('target','_blank'); output.setAttribute('rel','noopener noreferrer'); }
    }
    for (const child of source.childNodes) copy(child, output);
    target.appendChild(output);
  }
  const result = document.createDocumentFragment(); for (const child of template.content.childNodes) copy(child, result); return result;
}

function title(section: Pick<Section, 'heading' | 'eyebrow'>, level: 'h2' | 'h3' = 'h2') {
  const node = el(level, 'rc-display-l');
  const context = el('span', 'rc-eyebrow', headingContext(section.eyebrow)); context.dataset.headingContext = '';
  const text = el('span', undefined, section.heading); text.dataset.headingText = '';
  node.append(context, text); return node;
}

function heading(section: Section) {
  const head = el('div', 'rc-sectionhead');
  if (section.heading) { const left = el('div'); left.append(title(section)); head.append(left); }
  if (section.intro) head.append(el('p', 'rc-lede', section.intro)); return head;
}

function body(text: string | null | undefined, className = 'rc-prose rc-measure') {
  const node = el('div', className); node.append(markdown(text)); return node;
}

function workImage(slide: WorkSlide, cmsOrigin: string) {
  const frame = el('div', 'rc-preview-work-image'); frame.style.aspectRatio = `${slide.width} / ${slide.height}`;
  const image = el('img'); setPublicImageSource(image, slide.src, cmsOrigin); image.alt = slide.alt; image.loading = 'lazy'; image.decoding = 'async';
  image.width = slide.sheet?.sourceWidth || slide.width; image.height = slide.sheet?.sourceHeight || slide.height;
  if (slide.sheet) { image.className = 'sheet'; image.style.width = `${slide.sheet.sourceWidth / slide.width * 100}%`; image.style.transform = `translate${slide.sheet.direction === 'horizontal' ? 'X' : 'Y'}(-${slide.sheet.index * slide.sheet.offsetPx / (slide.sheet.direction === 'horizontal' ? slide.sheet.sourceWidth : slide.sheet.sourceHeight) * 100}%)`; }
  frame.append(image); return frame;
}

function renderHero(page: Page, context: Context) {
  const hero = document.querySelector<HTMLElement>('[data-preview-hero]'); if (hero) hero.hidden = page.showHero === false;
  const fallback = document.querySelector<HTMLElement>('[data-preview-hidden-hero-heading]'); if (fallback) { fallback.hidden = page.showHero !== false; fallback.textContent = page.headline || page.title || 'Page'; }
  for (const key of ['headline','eyebrow','lede'] as const) for (const node of document.querySelectorAll<HTMLElement>(`[data-live-field="${key}"]`)) {
    const value = key === 'headline' ? page.headline || page.title || 'Page' : key === 'eyebrow' ? headingContext(page.eyebrow) : page.lede || '';
    if (node.textContent !== value) node.textContent = value;
    if (key === 'lede') node.hidden = !value;
  }
  const primary = document.querySelector<HTMLAnchorElement>('[data-live-link="primary"]');
  if (primary) { const next = action(page.primaryLabel, page.primaryHref, context.settings, true); primary.hidden = !next; if (next) { primary.href = next.href; primary.replaceChildren(...next.childNodes); } else primary.removeAttribute('href'); }
  const image = document.querySelector<HTMLImageElement>('[data-live-image="leadImage"]');
  if (image) { const src = mediaUrl(page.leadImage, context.cmsUrl); image.hidden = !src; if (src) {
    const width = page.leadImage?.width, height = page.leadImage?.height;
    const hasDimensions = Number.isSafeInteger(width) && Number.isSafeInteger(height) && width! > 0 && height! > 0;
    image.width = hasDimensions ? width! : 1248;
    image.height = hasDimensions ? height! : 700;
    setPublicImageSource(image, src, context.cmsUrl); image.alt = page.leadImage?.alt || '';
  } else { image.removeAttribute('src'); image.alt = ''; } }
  const breadcrumb = hero?.querySelector('[aria-current="page"]'); if (breadcrumb) breadcrumb.textContent = page.title || page.headline || 'Page';
  const links = document.querySelector('[data-preview-hero-links]'); const rows = page.layoutVersion === 2 ? page.heroLinks || [] : page.heroLinks ?? page.modules?.heroLinks;
  if (links && Array.isArray(rows)) { links.replaceChildren(); for (const row of rows) { const link = action(row.label, row.url, context.settings); if (link) links.append(link); } }
}

function render(page: Page, context: Context) {
  if (!page || typeof page !== 'object') return;
  const resolved = { ...page, pathname: page.pathname || location.pathname };
  renderHero(expandTokens(resolved, context.settings), context); document.title = page.metaTitle || `${page.title || page.headline || 'Page draft'} · Red Clover Software`;
  const root = document.querySelector('[data-preview-sections]'); if (!root) return;
  root.replaceChildren();
  if (context.failed.length) { const warning = el('p','rc-preview-warning',`Preview could not load ${context.failed.join(', ')}. Related lists may be incomplete; reload after the CMS is available.`); warning.setAttribute('role','status'); root.append(warning); }
  const sections = expandTokens(resolvePageSections(resolved, context.settings) as Section[], context.settings);
  sections.forEach((section, index) => renderSection(section, index, root, resolved, context));
}

function renderSection(source: Section, index: number, root: Element, page: Page, context: Context) {
  const homePage = page.pathname === '/' ? page : context.pages.find(item => item.pathname === '/');
  const presentation = galleryPresentation(source, page.pathname, homePage, context.cmsUrl);
  let section = presentation.section;
  const id = section.anchor || `section-${section.id || index + 1}`;
  if (section.blockType === 'contactForm') section = { ...section, heading: section.heading ?? 'Tell us what you have in mind.' };
  if (section.blockType === 'ticker') {
    const ticker = el('div', home.ticker); ticker.setAttribute('aria-hidden','true'); ticker.dataset.sectionType = 'ticker'; if (section.anchor) ticker.id = section.anchor;
    const inner = el('div','rc-container'); for (const [i,item] of (section.items || []).entries()) { if (i) { const mark = el('img'); mark.src='/assets/mark-ticker.svg'; mark.alt=''; mark.width=16; mark.height=16; if (i > 1) mark.dataset.tickerExtra='1'; inner.append(mark); } const label = el('span',undefined,item.label ?? item.title); if (i > 1) label.dataset.tickerExtra='1'; inner.append(label); }
    ticker.append(inner); root.append(ticker); return;
  }
  const block = el('section', `rc-section${section.variant === 'feature' ? ` ${home.accessibilitySection}` : ''}`);
  block.dataset.sectionType = section.blockType; if (section.id) block.dataset.sectionId = section.id;
  if (section.anchor) block.id = section.anchor; if (section.theme === 'ink') block.dataset.theme = 'ink';
  const container = el('div', `rc-container${section.blockType === 'callout' ? ` ${styles.callout}` : ''}`);
  if (section.variant === 'feature') {
    const frame = el('div',home.accessibilityFrame); const intro = el('div',home.accessibilityIntro);
    if (section.heading) intro.append(title(section)); if (section.intro) intro.append(el('p','rc-lede',section.intro)); if (section.body) intro.append(body(tokens(section.body,context.settings),'rc-prose'));
    const link = action(section.label,section.href,context.settings); if (link) intro.append(link);
    const list = el('ol',home.accessibilitySteps); for (const item of section.items || []) { const li = el('li'); li.append(el('h3','rc-heading',item.title),el('p',undefined,item.description)); const itemLink = action(item.label,item.href,context.settings); if (itemLink) li.append(itemLink); list.append(li); }
    frame.append(intro,list); container.append(frame);
  } else {
    if (section.heading || section.intro) container.append(heading(section)); if (section.body) container.append(body(tokens(section.body,context.settings),section.blockType === 'contactForm' ? `rc-prose ${contactStyles.intro}` : `rc-prose rc-measure ${styles.body}`));
    renderContents(section,container,page,context,id,presentation.slides);
    const isCallout = section.blockType === 'callout';
    const address = isCallout ? emailCalloutAddress(section.label, section.href) : undefined;
    const link = action(address ? 'Email the studio' : section.label, section.href, context.settings, isCallout);
    if (link) {
      const wrapper = el(section.blockType === 'contactForm' ? 'p' : 'div', section.blockType === 'contactForm' ? undefined : styles.action);
      wrapper.append(link);
      if (address) { link.classList.add(styles.emailButton); wrapper.append(el('p', styles.emailAddress, address)); }
      container.append(wrapper);
    }
  }
  if (section.blockType === 'contactForm' && container.querySelector('h2')?.id) block.setAttribute('aria-labelledby',container.querySelector('h2')!.id);
  block.append(container); root.append(block);
}

function renderContents(section: Section, container: HTMLElement, page: Page, context: Context, id: string, slides: WorkSlide[]) {
  // Rebuild from current data, including empty arrays, rather than cloning a
  // previously rendered card whose hidden content may belong to an old value.
  if (section.blockType === 'features' || section.blockType === 'steps') {
    const list = el(section.blockType === 'steps' ? 'ol' : 'div',section.blockType === 'steps' ? home.process : styles.features);
    for (const item of section.items || []) { const card = el(section.blockType === 'steps' ? 'li' : 'div'); card.append(el('h3','rc-heading',item.title)); if (item.description) card.append(el('p',undefined,item.description)); const link = action(item.label,item.href,context.settings); if (link) card.append(link); list.append(card); }
    container.append(list);
  } else if (section.blockType === 'faq') {
    const list = el('div',styles.faq); for (const item of section.items || []) { const details = el('details'); const summary=el('summary',undefined,item.question); const sign=el('span',undefined,'+'); sign.setAttribute('aria-hidden','true'); summary.append(sign); details.append(summary,body(item.answer,'rc-prose')); list.append(details); } container.append(list);
  } else if (section.blockType === 'stats') {
    const list=el('div',home.stats); for (const item of section.items || []) { const card=el('div'); const url=safeHref(tokens(item.href,context.settings)); const target=url ? el('a',styles.statLink) : card; if (target instanceof HTMLAnchorElement && url) target.href=url; target.append(el('b',undefined,item.label),el('span',undefined,item.title)); if (target !== card) card.append(target); if (item.description) card.append(el('p',undefined,item.description)); list.append(card); } container.append(list);
  } else if (section.blockType === 'gallery') {
    if (!slides.length) return;
    const hasAside = section.aside && (['heading','lede','body'].some(key => Boolean(section.aside?.[key as keyof Module])) || (section.aside.label && safeHref(section.aside.href)));
    const hasSidebar = hasAside || (section.showTeasers && slides.length > 1);
    const grid = el('div', hasSidebar ? home.workGrid : page.pathname === '/work' ? undefined : styles.gallery);
    if (page.pathname === '/work') {
      const list = el('ul', styles.portfolio); list.setAttribute('role', 'list'); list.setAttribute('aria-label', 'Selected mobile work');
      for (const slide of slides) {
        const item = el('li'); const figure = el('figure');
        figure.append(workImage(slide, context.cmsUrl), el('figcaption', undefined, slide.name));
        item.append(figure); list.append(item);
      }
      grid.append(list);
    } else grid.append(createWorkCarousel(slides, context.cmsUrl));
    if (hasSidebar) { const aside=el('div',home.workIntro); if (section.aside?.heading) aside.append(title(section.aside,'h3')); if (section.aside?.lede) aside.append(el('p',undefined,section.aside.lede)); if (section.aside?.body) aside.append(body(tokens(section.aside.body,context.settings),'rc-prose')); const link=action(section.aside?.label,section.aside?.href,context.settings); if (link) aside.append(link); if (section.showTeasers) { const teasers=el('div',home.workTeasers); for (const slide of slides.slice(1,3)) { const figure=el('figure'); figure.append(workImage(slide, context.cmsUrl),el('figcaption','rc-label',slide.name)); teasers.append(figure); } aside.append(teasers); } grid.append(aside); }
    container.append(grid);
  } else if (section.blockType === 'serviceCards') {
    const available=[...context.pages.filter(item=>item.pathname !== page.pathname),page].filter(item=>item.pathname.startsWith('/services/') && !item.serviceCard?.hidden).sort((a,b)=>(a.serviceCard?.order ?? 0)-(b.serviceCard?.order ?? 0) || a.title.localeCompare(b.title));
    const selected=section.serviceMode === 'selected' ? (section.servicePaths || []).flatMap(entry=>available.filter(item=>item.pathname === entry.pathname)) : available;
    const cards=expandTokens([...selected.map(service=>{ const legacy=service.layoutVersion === 2 ? undefined : service.modules?.services as Module | undefined; return {title:service.serviceCard?.heading ?? legacy?.heading ?? service.title,description:service.serviceCard?.description ?? legacy?.lede ?? service.lede,label:service.serviceCard?.label ?? legacy?.label ?? 'Explore the service',href:service.pathname}; }),...(section.items || [])],context.settings);
    const list=el('div',home.services); for (const [i,item] of cards.entries()) { const url=safeHref(tokens(item.href,context.settings)); const card=el(url ? 'a' : 'article',`${home.service}${item.href === '/small-business' ? ` ${home.fast}` : ''}`); if (card instanceof HTMLAnchorElement && url) card.href=url; if (url) { const number=el('span',home.num,String(i+1).padStart(2,'0')); number.setAttribute('aria-hidden','true'); card.append(number); } card.append(el('h3','rc-heading',item.title)); if (item.description) card.append(el('p',undefined,item.description)); if (url) { const end=el('span',home.serviceEnd); const arrow=el('span',undefined,'→'); arrow.setAttribute('aria-hidden','true'); end.append(el('span',undefined,item.label || 'Learn more'),arrow); card.append(end); } list.append(card); } container.append(list);
  } else if (section.blockType === 'products') {
    const list=el('div',core.products); for (const [i,product] of (section.products || []).entries()) {
      const article=el('article',`${core.product}${i%2 ? ` ${core.reverse}` : ''}`); const visual=el('div',core.productVisual); const source=mediaUrl(product.image,context.cmsUrl);
      if (source) { const image=el('img'); setPublicImageSource(image, source, context.cmsUrl); image.alt=product.image?.alt || ''; image.width=product.image?.width || 900; image.height=product.image?.height || 700; image.loading='lazy'; visual.append(image); }
      else { const poster=el('div',core.productPoster); poster.setAttribute('role','img'); poster.setAttribute('aria-label',`${product.name} graphic`); poster.append(el('span','rc-label',`Red Clover / Product ${String(i+1).padStart(2,'0')}`),el('strong',undefined,product.name),el('span',core.posterLine),el('span','rc-label','Independent software')); visual.append(poster); }
      const text=el('div',core.productText); text.append(el('h3','rc-display-l',product.name),el('p',undefined,product.story));
      if (product.technicalNotes?.length) { const tech=el('div',core.tech); const tags=el('ul'); for (const note of product.technicalNotes) { const li=el('li'); const icon=el('span',undefined,'▣'); icon.setAttribute('aria-hidden','true'); li.append(icon,document.createTextNode(note.label)); tags.append(li); } tech.append(el('span','rc-label','Under the hood'),tags); text.append(tech); }
      const link=action(`Visit ${product.name}`,product.externalUrl,context.settings); if (link) { link.target='_blank'; link.rel='noopener noreferrer'; const arrow=link.querySelector('span'); if (arrow) arrow.textContent='↗'; text.append(link); } article.append(visual,text); list.append(article);
    } container.append(list);
  } else if (section.blockType === 'caseStudies') {
    const selected=section.limit && section.limit>0 ? context.studies.slice(0,section.limit) : context.studies;
    if (!selected.length) {
      if (section.emptyHeading || section.emptyBody) {
        const empty=el('div',core.empty);
        if (section.emptyHeading) empty.append(el('h3','rc-heading',section.emptyHeading));
        if (section.emptyBody) empty.append(el('p',undefined,section.emptyBody));
        container.append(empty);
      }
    } else {
      const list=el('div',core.studyGrid);
      for (const study of selected) {
        const card=el('a',core.studyCard); card.href=`/work/${encodeURIComponent(study.slug)}`;
        card.append(el('span','rc-label',study.nameWithheld ? 'Name withheld' : study.sector || 'Case study'),el('h3','rc-heading',study.title),el('p',undefined,study.summary),el('span','rc-label',`${section.actionLabel || 'Read the case study'} →`));
        list.append(card);
      }
      container.append(list);
    }
  } else if (section.blockType === 'studioNotes') {
    const rows=section.notesSource === 'custom' ? section.notes || [] : context.settings.fieldNotes;
    const notes=rows == null ? [{src:'/assets/studio-desk.webp',alt:'The developer at a desk in the studio',caption:'At the desk',url:undefined},{src:'/assets/south-shore.webp',alt:'Harbour and colourful buildings on the South Shore of Nova Scotia',caption:'The South Shore',url:undefined}] : rows.slice(0,section.compact ? 2 : 4).flatMap(note=>{const src=mediaUrl(note.photo,context.cmsUrl); return src ? [{src,alt:note.photo?.alt || note.caption,caption:note.caption,url:safeHref(note.postUrl)}] : [];});
    const list=el('div',notesStyles.notes); for (const note of notes) { const tile=el(note.url ? 'a' : 'figure',notesStyles.tile); if (tile instanceof HTMLAnchorElement && note.url) { tile.href=note.url; tile.target='_blank'; tile.rel='noopener noreferrer'; tile.setAttribute('aria-label',`${note.caption}, opens in a new tab`); } const image=el('img'); setPublicImageSource(image, note.src, context.cmsUrl); image.alt=note.alt; image.width=640; image.height=640; image.loading='lazy'; tile.append(image,el(note.url ? 'span' : 'figcaption','rc-label',`${note.caption}${note.url ? ' ↗' : ''}`)); list.append(tile); } container.append(list);
  } else if (section.blockType === 'contactForm') renderContactForm(section,container,id,context.settings);
}

function renderContactForm(section: Section, container: HTMLElement, id: string, settings: Settings) {
  const form=el('form',contactStyles.form); form.addEventListener('submit',event=>event.preventDefault());
  const formID=`contact-${id.replace(/[^a-zA-Z0-9_-]/g,'-')}`;
  const heading=container.querySelector('h2'); if (heading) heading.id=`${formID}-heading`;
  form.append(el('p',contactStyles.required,'Name, email and message are required.'));
  const row=el('div',contactStyles.row); form.append(row);
  for (const [name,label,type,autocomplete,maxLength] of [['name','Your name','text','name','100'],['email','Email address','email','email','254'],['company','Company (optional)','text','organization','150'],['message','Your message','textarea','','6000']]) {
    const field=el('div',contactStyles.field); const labelNode=el('label',undefined,label); labelNode.htmlFor=`${formID}-${name}`;
    const input=type === 'textarea' ? el('textarea') : el('input'); input.id=labelNode.htmlFor; input.name=name; input.maxLength=Number(maxLength); input.required=name !== 'company';
    if (input instanceof HTMLInputElement) { input.type=type; input.setAttribute('autocomplete',autocomplete); }
    if (input instanceof HTMLTextAreaElement) { input.rows=7; input.minLength=20; input.setAttribute('aria-describedby',`${formID}-hint`); }
    field.append(labelNode,input);
    if (name === 'message') { const hint=el('p',contactStyles.hint,'Use a few plain-language sentences (20–6,000 characters). Send code, logs or technical tokens by email instead. Your message and contact details are emailed to the studio so we can reply.'); hint.id=`${formID}-hint`; field.append(hint); }
    if (name === 'name' || name === 'email') row.append(field); else form.append(field);
  }
  const actions=el('div',contactStyles.actions); const button=el('button','rc-button',`${section.submitLabel || 'Send message'} →`); button.type='submit'; button.disabled=true; actions.append(button);
  const email=action('Email instead',`mailto:${settings.contactEmail}`,settings); if (email) actions.append(email);
  form.append(actions);
  const status = el('p', contactStyles.status, 'Editor preview only. Open the published page to send a message.');
  status.dataset.contactStatus = ''; status.setAttribute('role', 'status'); status.setAttribute('aria-atomic', 'true');
  container.append(form, status);
}
