/**
 * Homepage-only enhancement adapted from the supplied clover-lawn prototype.
 * The H1 and every link are Astro HTML; this script only paints a background
 * into the text and draws decorative SVGs below the content. No frame loop.
 */
type Point = [number, number];
type Row = 'back' | 'front';
type Tones = { leaf: string; stem: string; head: string; dark: string; vein?: string };
type Plant = [number, string];
type Box = { x: number; y: number; r: number; b: number; w: number; h: number };

const n = (value: number) => Math.round(value * 10) / 10;
const rectangle = (x: number, y: number, w: number, h: number, color: string) =>
  `<rect x="${n(x)}" y="${n(y)}" width="${n(Math.max(w, 0))}" height="${n(Math.max(h, 0))}" fill="${color}"/>`;
const polygon = (points: Point[], color: string) =>
  `<polygon points="${points.map(([x, y]) => `${n(x)},${n(y)}`).join(' ')}" fill="${color}"/>`;
const line = (x1: number, y1: number, x2: number, y2: number, color: string, width = 1) =>
  `<line x1="${n(x1)}" y1="${n(y1)}" x2="${n(x2)}" y2="${n(y2)}" stroke="${color}" stroke-width="${n(width)}"/>`;
const random = (initial: number) => {
  let seed = initial;
  return () => {
    seed = seed + 0x6d2b79f5 | 0;
    let t = Math.imul(seed ^ seed >>> 15, 1 | seed);
    t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t;
    return ((t ^ t >>> 14) >>> 0) / 4294967296;
  };
};
const mix = (left: string, right: string, ratio: number) => '#' + [1, 3, 5]
  .map(start => Math.round(parseInt(left.slice(start, start + 2), 16) * (1 - ratio) +
    parseInt(right.slice(start, start + 2), 16) * ratio).toString(16).padStart(2, '0'))
  .join('');

function spruce(x: number, base: number, height: number): Point[] {
  const right: Point[] = [];
  const width = height * .3;
  for (let tier = 1; tier <= 5; tier++) {
    const y = base - height + height * tier / 5 * .9;
    const spread = width * tier / 5 * (.8 + .2 * (tier % 2));
    right.push([x + spread, y]);
    if (tier < 5) right.push([x + spread * .3, y + 1]);
  }
  right.push([x + 2, base - height * .06], [x + 2, base + 2]);
  return [[x, base - height], ...right, ...right.map(([px, py]): Point => [2 * x - px, py]).reverse()];
}

function paintLetters(width: number, height: number, top: number, baseline: number, fontSize: number,
  colors: ReturnType<typeof palette>): string {
  const { ink, plum, clover, ember, gold } = colors;
  const stops = [ink, mix(ink, plum, .3), mix(ink, plum, .6), plum,
    mix(plum, clover, .3), mix(plum, clover, .6), clover,
    mix(clover, ember, .45), ember, mix(ember, gold, .5), gold];
  let shapes = rectangle(0, 0, width, height, ink);
  stops.forEach((color, index) => {
    const edge = (i: number) => top + (baseline - top) * (1 - Math.pow(1 - i / stops.length, 1.7));
    shapes += rectangle(0, edge(index), width, edge(index + 1) - edge(index) + .6, color);
  });
  shapes += rectangle(0, baseline, width, height - baseline, gold);
  const scale = fontSize / 184;
  const cap = fontSize * .705;
  const secondTop = baseline - cap;
  const cloud = (start: number, end: number, y: number, size: number, dark: string, highlight: string) => {
    const edge = size * scale;
    return polygon([[start, y], [start + edge * 1.6, y - edge],
      [end - edge * 2.4, y - edge], [end, y]], dark) +
      rectangle(start + edge * 1.2, y - 1, end - start - edge * 2.8,
        Math.max(1.5, 2.5 * scale), highlight);
  };
  shapes += cloud(width * .02, width * .5, top + cap * .52, 11,
    mix(ink, plum, .45), mix(plum, clover, .55));
  shapes += cloud(width * .3, width * .78, top + cap * .74, 7, mix(ink, plum, .7), clover);
  shapes += cloud(width * .42, width * 1.02, secondTop + cap * .3, 12,
    mix(ink, plum, .6), mix(clover, ember, .4));
  shapes += cloud(-10, width * .3, secondTop + cap * .58, 8, plum, ember);
  const r = random(4);
  for (let x = -6 * scale; x < width * .5; x += (7 + r() * 10) * scale)
    shapes += polygon(spruce(x, baseline, (16 + r() * 34 + (x < width * .18 ? 10 : 0)) * scale), ink);
  for (let x = width * .66; x < width * .86; x += (8 + r() * 12) * scale)
    shapes += polygon(spruce(x, baseline, (10 + r() * 20) * scale), ink);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="${n(width)}" height="${n(height)}" viewBox="0 0 ${n(width)} ${n(height)}">${shapes}</svg>`;
}

function palette() {
  const css = getComputedStyle(document.documentElement);
  const color = (name: string, fallback: string) => css.getPropertyValue(name).trim() || fallback;
  return {
    ink: color('--ink', '#16101a'), paper: color('--paper', '#f0ebe1'),
    plum: color('--plum', '#601350'), clover: color('--clover', '#d8538f'),
    leaf: color('--leaf', '#1a4b36'), ember: color('--ember', '#f0623a'),
    gold: color('--gold', '#f4b544'),
  };
}

function cloverLeaf(x: number, y: number, size: number, rotation: number, fill: string, vein?: string) {
  let shapes = '';
  for (const direction of [-90, 30, 150]) {
    const angle = (direction + rotation) * Math.PI / 180;
    const cx = x + Math.cos(angle) * size * .52;
    const cy = y + Math.sin(angle) * size * .52;
    shapes += `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(size * .56)}" ry="${n(size * .44)}" transform="rotate(${n(direction + rotation)} ${n(cx)} ${n(cy)})" fill="${fill}"/>`;
    if (vein && size > 7) {
      const perpendicular = angle + Math.PI / 2, centre = size * .5, half = size * .2;
      const points: Point[] = [
        [x + Math.cos(angle) * centre + Math.cos(perpendicular) * half, y + Math.sin(angle) * centre + Math.sin(perpendicular) * half],
        [x + Math.cos(angle) * (centre + size * .16), y + Math.sin(angle) * (centre + size * .16)],
        [x + Math.cos(angle) * centre - Math.cos(perpendicular) * half, y + Math.sin(angle) * centre - Math.sin(perpendicular) * half],
      ];
      shapes += `<polyline points="${points.map(([px, py]) => `${n(px)},${n(py)}`).join(' ')}" fill="none" stroke="${vein}" stroke-width="1.1"/>`;
    }
  }
  return shapes;
}

function flowerHead(x: number, y: number, radius: number, fill: string, dark: string, leaves: string, paper: string) {
  let shapes = '';
  for (const side of [-1, 1]) {
    const cx = x + side * radius * .7, cy = y + radius * .95;
    shapes += `<ellipse cx="${n(cx)}" cy="${n(cy)}" rx="${n(radius * .62)}" ry="${n(radius * .3)}" transform="rotate(${side * 28} ${n(cx)} ${n(cy)})" fill="${leaves}"/>`;
  }
  shapes += `<ellipse cx="${n(x)}" cy="${n(y)}" rx="${n(radius * .86)}" ry="${n(radius)}" fill="${fill}"/>`;
  for (let petal = 0; petal < 11; petal++) {
    const angle = (-90 + (petal - 5) * 24) * Math.PI / 180;
    const inner = radius * .55, outer = radius * 1.18, cy = y + radius * .1;
    shapes += line(x + Math.cos(angle) * inner * .86, cy + Math.sin(angle) * inner,
      x + Math.cos(angle) * outer * .86, cy + Math.sin(angle) * outer,
      petal % 2 ? fill : dark, Math.max(.9, radius * .2));
  }
  shapes += `<circle cx="${n(x - radius * .25)}" cy="${n(y - radius * .3)}" r="${n(Math.max(.8, radius * .2))}" fill="${mix(fill, paper, .45)}"/>`;
  return shapes;
}

function lawn(width: number, height: number, aside: Box, baseline: number,
  stacked: boolean, colors: ReturnType<typeof palette>) {
  const r = random(21);
  const cap = (x: number) => {
    if (stacked || (x > aside.x - 16 && x < aside.r + 16)) return aside.b + 12;
    return baseline + 18;
  };
  const back: Tones = {
    leaf: mix(colors.paper, colors.leaf, .2), stem: mix(colors.paper, colors.leaf, .24),
    head: mix(colors.paper, colors.clover, .28), dark: mix(colors.paper, colors.clover, .42),
  };
  const front: Tones = {
    leaf: mix(colors.paper, colors.leaf, .44), stem: mix(colors.paper, colors.leaf, .5),
    head: mix(colors.paper, colors.clover, .62), dark: mix(colors.paper, colors.plum, .55),
    vein: mix(colors.paper, colors.leaf, .12),
  };
  const makePlant = (x: number, tones: Tones, scale: number, probability: number) => {
    const flowers = r() < probability;
    const desired = (flowers ? 34 + r() * 34 : 16 + r() * 24) * scale;
    const plantHeight = Math.min(height - cap(x) - (flowers ? 8 : 6) * scale, desired);
    if (plantHeight < 8) return '';
    const tipX = x + (r() - .5) * 10 * scale;
    const tipY = height - plantHeight;
    let shapes = `<path d="M${n(x)} ${n(height + 2)}Q${n(x + (r() - .5) * 8)} ${n(height - plantHeight * .5)} ${n(tipX)} ${n(tipY)}" fill="none" stroke="${tones.stem}" stroke-width="${n(1.1 * scale + .2)}"/>`;
    if (flowers) {
      shapes += cloverLeaf(x + (tipX - x) * .45 + (r() < .5 ? -1 : 1) * 6 * scale,
        height - plantHeight * .4, (8.5 + r() * 3.5) * scale,
        (r() - .5) * 40, tones.leaf, tones.vein);
      shapes += flowerHead(tipX, tipY - 2 * scale, (6 + r() * 2.5) * scale,
        tones.head, tones.dark, tones.leaf, colors.paper);
    } else {
      shapes += cloverLeaf(tipX, tipY, (10 + r() * 6) * scale, (r() - .5) * 50, tones.leaf, tones.vein);
    }
    return shapes;
  };
  let carpet = '';
  const plants: Record<Row, Plant[]> = { back: [], front: [] };
  for (let x = -8; x < width + 8; x += 5 + r() * 6)
    carpet += cloverLeaf(x, height - 2 - r() * 5, 4 + r() * 3, r() * 60, back.leaf);
  for (let x = -8; x < width + 8; x += 7 + r() * 9) {
    const plant = makePlant(x, back, .85, .2);
    if (plant) plants.back.push([x, plant]);
  }
  for (let x = -8; x < width + 8; x += 13 + r() * 17) {
    const plant = makePlant(x, front, 1, .3);
    if (plant) plants.front.push([x, plant]);
  }
  // The art never enters either text column, even if CMS copy grows.
  const top = Math.floor(Math.min(cap(-8), cap(width / 2), cap(width + 8), cap(aside.x)) - 16);
  return { carpet, plants, top };
}

function breeze(height: number, top: number, plants: Record<Row, Plant[]>): string {
  const strip = 44, stripHeight = Math.ceil(height + 6 - top);
  const variation = random(77);
  let result = '';
  const rows: Record<Row, { period: number; speed: number; amplitude: number }> = {
    back: { period: 7.4, speed: 150, amplitude: -3.2 },
    front: { period: 6, speed: 190, amplitude: -5.4 },
  };
  for (const row of ['back', 'front'] as const) {
    const settings = rows[row];
    const buckets = new Map<number, string>();
    for (const [x, svg] of plants[row]) {
      const index = Math.floor((x + 8) / strip);
      buckets.set(index, (buckets.get(index) || '') + svg);
    }
    for (const [index, svg] of buckets) {
      const start = index * strip - 8;
      const phase = ((start + strip / 2) / settings.speed) % settings.period;
      const delay = -((settings.period - phase) % settings.period);
      const amplitude = settings.amplitude * (.85 + variation() * .3);
      result += `<div data-hero-strip style="left:${n(start)}px;top:${n(top)}px;width:${strip}px;height:${stripHeight}px;--period:${settings.period}s;--delay:${n(delay)}s;--amplitude:${n(amplitude)}deg">` +
        `<svg xmlns="http://www.w3.org/2000/svg" width="${strip}" height="${stripHeight}" viewBox="${n(start)} ${n(top)} ${strip} ${stripHeight}" style="overflow:visible">${svg}</svg></div>`;
    }
  }
  return result;
}

/** Mount after Astro renders. Payload's preview may replace headline text. */
export function mountCloverHero(hero: HTMLElement): void {
  const art = hero.querySelector<HTMLElement>('[data-hero-art]');
  const heading = hero.querySelector<HTMLHeadingElement>('[data-hero-title]');
  const visibleHeading = hero.querySelector<HTMLElement>('[data-live-field="headline"]');
  const aside = hero.querySelector<HTMLElement>('[data-hero-aside]');
  if (!art || !heading || !visibleHeading || !aside) return;
  const colors = palette();
  let frame = 0;
  let offscreen = false;
  let stopped = false;
  const observer = 'IntersectionObserver' in window ? new IntersectionObserver(([entry]) => {
    offscreen = !entry.isIntersecting;
    art.toggleAttribute('data-in-view', !offscreen);
  }) : undefined;
  if (observer) observer.observe(hero);
  else art.setAttribute('data-in-view', '');

  const render = () => {
    frame = 0;
    if (stopped || !hero.isConnected) return;
    const heroRect = hero.getBoundingClientRect();
    const titleRect = heading.getBoundingClientRect();
    const asideRect = aside.getBoundingClientRect();
    if (heroRect.width <= 0 || heroRect.height <= 0 || titleRect.width <= 0) return;
    const rel = (rect: DOMRect): Box => ({
      x: rect.left - heroRect.left, y: rect.top - heroRect.top,
      r: rect.right - heroRect.left, b: rect.bottom - heroRect.top,
      w: rect.width, h: rect.height,
    });
    const title = rel(titleRect), asideBox = rel(asideRect);
    const fontSize = parseFloat(getComputedStyle(heading).fontSize);
    const sun = visibleHeading.querySelector<HTMLElement>('.rc-sun');
    const textRects: DOMRect[] = [];
    for (const node of visibleHeading.childNodes) {
      if (node.nodeType !== Node.TEXT_NODE || !node.textContent?.trim()) continue;
      const selection = document.createRange();
      selection.selectNodeContents(node);
      textRects.push(...Array.from(selection.getClientRects()).filter(rect => rect.width > 1));
    }
    const top = textRects.length ? Math.min(...textRects.map(rect => rect.top - titleRect.top)) : fontSize * .04;
    const lastLine = textRects.length ? Math.max(...textRects.map(rect => rect.bottom - heroRect.top)) : title.b;
    const baseline = sun ? sun.getBoundingClientRect().bottom - heroRect.top : lastLine - fontSize * .14;
    hero.removeAttribute('data-painted');
    heading.style.removeProperty('background-image');
    if (textRects.length && Number.isFinite(fontSize) && fontSize > 0 &&
        (CSS.supports('background-clip', 'text') || CSS.supports('-webkit-background-clip', 'text'))) {
      const painted = paintLetters(title.w, title.h, Math.max(0, top), baseline - title.y, fontSize, colors);
      heading.style.backgroundImage = `url("data:image/svg+xml,${encodeURIComponent(painted)}")`;
      heading.style.backgroundSize = `${n(title.w)}px ${n(title.h)}px`;
      hero.setAttribute('data-painted', '');
    }
    const stacked = asideBox.y > title.b - 4;
    const parts = lawn(heroRect.width, heroRect.height, asideBox, baseline, stacked, colors);
    art.innerHTML = `<svg xmlns="http://www.w3.org/2000/svg" width="${n(heroRect.width)}" height="${n(heroRect.height)}" viewBox="0 0 ${n(heroRect.width)} ${n(heroRect.height)}" preserveAspectRatio="none">${parts.carpet}</svg>` +
      `<div data-hero-lawn>${breeze(heroRect.height, parts.top, parts.plants)}</div>`;
    if (offscreen) art.removeAttribute('data-in-view');
  };
  const schedule = () => {
    if (stopped) return;
    cancelAnimationFrame(frame);
    frame = requestAnimationFrame(render);
  };
  const resize = 'ResizeObserver' in window ? new ResizeObserver(schedule) : undefined;
  if (resize) resize.observe(hero);
  else window.addEventListener('resize', schedule);
  const content = new MutationObserver(schedule);
  content.observe(visibleHeading, { subtree: true, childList: true, characterData: true });
  content.observe(aside, { subtree: true, childList: true, characterData: true });
  document.fonts?.ready.then(schedule);
  const onPageShow = () => {
    if (!offscreen) art.setAttribute('data-in-view', '');
    schedule();
  };
  window.addEventListener('pageshow', onPageShow);
  const onPageHide = (event: PageTransitionEvent) => {
    if (event.persisted) {
      art.removeAttribute('data-in-view');
      return;
    }
    stopped = true;
    cancelAnimationFrame(frame);
    resize?.disconnect();
    observer?.disconnect();
    content.disconnect();
    window.removeEventListener('resize', schedule);
    window.removeEventListener('pageshow', onPageShow);
    window.removeEventListener('pagehide', onPageHide);
  };
  window.addEventListener('pagehide', onPageHide);
  schedule();
}
