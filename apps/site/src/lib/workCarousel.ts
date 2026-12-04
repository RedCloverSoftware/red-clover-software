import type { WorkSlide } from './gallery';
import { setPublicImageSource } from './contentUrls';
import styles from '../components/WorkCarousel.module.css';

const tag = 'red-clover-carousel';

/** One controller for server-rendered galleries and editor-created galleries. */
function enhance(root: HTMLElement): () => void {
  const controller = new AbortController();
  const { signal } = controller;
  const slides = Array.from(root.querySelectorAll<HTMLElement>('[data-slide]'));
  const buttons = Array.from(root.querySelectorAll<HTMLButtonElement>('[data-index]'));
  const counter = root.querySelector<HTMLElement>('[data-counter]');
  const status = root.querySelector<HTMLElement>('[data-slide-status]');
  const controls = root.querySelector<HTMLElement>('[data-controls]');
  const pause = root.querySelector<HTMLButtonElement>('[data-pause]');
  const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
  let current = 0;
  let visible = false;
  let hovered = false;
  let focused = root.contains(document.activeElement);
  let paused = false;
  let timer: ReturnType<typeof setInterval> | undefined;
  function stop() { clearInterval(timer); timer = undefined; }
  function show(index: number, announce = false) {
    if (!slides.length) return;
    current = (index + slides.length) % slides.length;
    slides.forEach((slide, i) => { slide.hidden = i !== current; });
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(i === current)));
    if (counter) counter.textContent = `${String(current + 1).padStart(2, '0')} / ${String(slides.length).padStart(2, '0')}`;
    // A focused selector already gives its name, position and pressed state.
    // Arrow buttons keep focus, so only those changes need a spoken update.
    if (status) status.textContent = announce
      ? `${current + 1} of ${slides.length}: ${slides[current].querySelector('figcaption')?.textContent || 'Screenshot'}`
      : '';
  }
  function sync() {
    stop();
    if (!paused && !hovered && !focused && visible && !motion.matches && !document.hidden && slides.length > 1) timer = setInterval(() => show(current + 1), 4800);
  }
  root.addEventListener('click', event => {
    const button = event.target instanceof Element ? event.target.closest<HTMLButtonElement>('button') : null;
    if (!button || !root.contains(button)) return;
    if (button.hasAttribute('data-pause')) {
      paused = !paused;
      button.setAttribute('aria-pressed', String(paused));
      button.textContent = paused ? 'Play slideshow' : 'Pause slideshow';
    } else if (button.hasAttribute('data-index')) {
      const index = Number(button.dataset.index);
      if (Number.isInteger(index) && index >= 0 && index < slides.length) show(index);
    } else if (button.dataset.step === '-1' || button.dataset.step === '1') show(current + Number(button.dataset.step), true);
    sync();
  }, { signal });
  root.addEventListener('mouseenter', () => { hovered = true; sync(); }, { signal });
  root.addEventListener('mouseleave', () => { hovered = false; sync(); }, { signal });
  root.addEventListener('focusin', () => { focused = true; sync(); }, { signal });
  root.addEventListener('focusout', event => { focused = event.relatedTarget instanceof Node && root.contains(event.relatedTarget); sync(); }, { signal });
  document.addEventListener('visibilitychange', sync, { signal });
  motion.addEventListener('change', sync, { signal });
  const observer = new IntersectionObserver(([entry]) => { visible = entry.isIntersecting; sync(); }, { threshold: 0.3 });
  observer.observe(root);
  if (controls) controls.hidden = slides.length < 2;
  if (pause) pause.setAttribute('aria-pressed', 'false');
  show(0);
  return () => { stop(); observer.disconnect(); controller.abort(); };
}

export function registerWorkCarousel() {
  if (customElements.get(tag)) return;
  customElements.define(tag, class extends HTMLElement {
    private cleanup?: () => void;
    connectedCallback() { this.cleanup?.(); this.cleanup = enhance(this); }
    disconnectedCallback() { this.cleanup?.(); this.cleanup = undefined; }
  });
}

/** Preview content is built with text nodes and property assignment, never HTML. */
export function createWorkCarousel(slides: WorkSlide[], cmsOrigin?: string): HTMLElement {
  registerWorkCarousel();
  const root = document.createElement(tag);
  root.className = styles.viewer;
  function node<K extends keyof HTMLElementTagNameMap>(name: K, className?: string, text?: string) {
    const element = document.createElement(name);
    if (className) element.className = className;
    if (text !== undefined) element.textContent = text;
    return element;
  }
  function button(label: string, text: string) {
    const element = node('button', undefined, text);
    element.type = 'button'; element.setAttribute('aria-label', label);
    return element;
  }
  const top = node('div', styles.top);
  const counter = node('span'); counter.dataset.counter = '';
  top.append(node('span', undefined, 'Selected mobile work'), counter);
  const stage = node('div', styles.stage);
  stage.setAttribute('role', 'group'); stage.setAttribute('aria-label', 'Portfolio screenshots');
  const controls = node('div', styles.controls); controls.dataset.controls = ''; controls.hidden = true;
  const previous = button('Previous screenshot', '←'); previous.dataset.step = '-1';
  const next = button('Next screenshot', '→'); next.dataset.step = '1';
  const dots = node('div', styles.dots); dots.setAttribute('role', 'group'); dots.setAttribute('aria-label', 'Choose a screenshot');
  slides.forEach((slide, index) => {
    const figure = node('figure'); figure.dataset.slide = ''; figure.hidden = index !== 0;
    const crop = node('div', styles.crop); crop.style.aspectRatio = `${slide.width} / ${slide.height}`;
    const img = node('img'); setPublicImageSource(img, slide.src, cmsOrigin);
    img.alt = slide.alt; img.width = slide.sheet?.sourceWidth || slide.width; img.height = slide.sheet?.sourceHeight || slide.height;
    img.loading = 'lazy'; img.decoding = 'async';
    if (slide.sheet) {
      img.dataset.sheet = ''; img.style.width = `${slide.sheet.sourceWidth / slide.width * 100}%`;
      img.style.transform = `translate${slide.sheet.direction === 'horizontal' ? 'X' : 'Y'}(-${slide.sheet.index * slide.sheet.offsetPx / (slide.sheet.direction === 'horizontal' ? slide.sheet.sourceWidth : slide.sheet.sourceHeight) * 100}%)`;
    }
    crop.append(img); figure.append(crop, node('figcaption', undefined, slide.name)); stage.append(figure);
    const dot = button(`Show ${slide.name}, ${index + 1} of ${slides.length}`, ''); dot.dataset.index = String(index); dot.setAttribute('aria-pressed', String(index === 0)); dots.append(dot);
  });
  const pause = node('button', styles.pause, 'Pause slideshow'); pause.type = 'button'; pause.dataset.pause = ''; pause.setAttribute('aria-pressed', 'false');
  const status = node('p', 'rc-sr'); status.dataset.slideStatus = '';
  status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite'); status.setAttribute('aria-atomic', 'true');
  controls.append(previous, dots, next, pause); root.append(top, stage, controls, status);
  return root;
}
