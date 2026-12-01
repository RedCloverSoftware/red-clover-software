# Red Clover Monolith — Design System

> Archived design reference: its examples describe the original visible-eyebrow and screenshot-sheet concepts. For the implemented site, follow `docs/ARCHITECTURE.md`, `docs/ACCESSIBILITY-RELEASE.md`, and the current Astro components. The earlier example markup and old package architecture below are not implementation instructions.

Monolith is the design system for Red Clover Software, a developer-led web studio on Nova Scotia's South Shore. Its job is to make a one-person studio read as **serious, creative and dependable** to corporate marketing teams, while giving small businesses an obvious, friendlier fast lane.

The look in one line: **brutal structure, boutique materials.** Tall condensed type, 3px ink borders and hard offset shadows supply the structure. Warm paper, deep plum and very small doses of a sunset gradient supply the warmth. Nothing is rounded. Nothing is blurred. The sunset gradient ("afterglow") only ever shows up as a thin line or a stepped shadow.

## Principles

1. **Structure is loud, colour is quiet.** Borders, type and shadows do the shouting. Colour is `ink` and `paper` almost everywhere; `plum` is the brand's one hue; the afterglow appears once per viewport at most.
2. **Everything you can press, presses.** Interactive objects sit on a hard shadow. On hover they lift (−2px, −2px, larger shadow). On press they sink into the shadow (`shadow-none`, translate by the shadow's offset). Nothing else in the UI moves on hover.
3. **Small on purpose.** The copy never pretends to be a big agency and never apologises for not being one. Say "I" where one person is doing the thing. Say "Red Clover" or "the studio" for the business. Never write "our team".
4. **Fast by default.** No UI libraries, one small script, self-hosted fonts, content visible without JavaScript. If an effect costs a Core Web Vital, cut the effect.
5. **Structure is information.** Numerals, eyebrows and dividers must say something true. Numbers only label real sequences (service order, process steps, form steps). Eyebrows name a place or a category, never decoration.

## Rules everyone applies

- Wrap every page in `.rc-site`. It is the `site` size container that all responsive rules query. Layout responds to container width (`cqi`, `@container site`), not the viewport.
- Paint sections with a surface theme, not with colours: default `paper`, `data-theme="ink"` for an inverse section, `data-theme="plum"` for the footer. Components restyle themselves through the semantic tokens (`bg`, `surface`, `text`, `text-muted`, `border`, `fill-strong`, `accent`, `link`, `focus-ring`).
- Never put a raw hex value in component CSS. Use semantic tokens first, primitives (`ink`, `plum`, `gold` …) only for fixed brand moments (the sun, the afterglow, the toast).
- Radius is `radius-0` everywhere. `radius-round` exists only for the sun disc and the status dot.
- Shadows are hard offsets from the `shadow-*` scale. Zero blur, ever. `shadow-sunset` is reserved for the Fast lane: its service card, its recommended package and its CTA.
- Set every display heading with `display-xxl`/`xl`/`l`/`m` (Archivo 900, width axis 62, uppercase via CSS). **Write the source text in sentence case**; the CSS uppercases it. `display-xxl` is used once on the whole site: the home hero.
- Labels, eyebrows, tags and form labels are `label` / `label-s` (JetBrains Mono, uppercase, tracked). Running text is `body` at ≤ `measure` (64ch).
- Borders: `bw` (3px) for any edge that defines an object, `bw-thin` (2px) for tags, underlines and checkboxes, `bw-hair` (1px, `rule` colour) only inside dense data.
- Every focusable element shows a 3px `focus-ring` outline with a 3px offset. Hit areas are at least `touch-min` (44px).
- Motion is mechanical: presses, wipes, slides. Use the `dur-*` and `ease-*` tokens. Content is readable before any animation runs, and `prefers-reduced-motion` stops everything that moves on its own.
- The home hero and the footer end with the **sun-stop**: the full stop replaced by a small sun sinking below its baseline. Mark it `aria-hidden` and keep a visually hidden "." for screen readers. Use it nowhere else.

## Surfaces at a glance

| Surface | How | Used for |
|---|---|---|
| Paper | default (`:root` / `data-theme="paper"`) | Every page body |
| Ink | `data-theme="ink"` on a section | One inverse section per page at most: "how it runs", "the bench", the CTA band |
| Plum | `data-theme="plum"` | The footer only |

## Building with it

Load, in order: `tokens.css` (generated from `tokens.json`), the fonts, `components/bundle.css` (the component stylesheet, published in the repo as `monolith.css`), then `components/bundle.js` (`window.Monolith`, published as `monolith.js`) at the end of `<body>`. Call `Monolith.init()` once. Every behaviour is opt-in through a `data-rc-*` attribute and every component works as plain HTML without the script.

Class names use the `rc-` prefix with BEM-style parts (`rc-card__arrow`) and modifiers (`rc-btn--primary`). Type styles are plain classes named after the token (`display-l`, `label`).

The sections below this one are the full guidelines: voice and copy, colour, typography, layout, depth and interaction, motion, imagery and icons, pages and flows, and engineering. Each component card carries its own markup contract, states and do/don't list.


---

# Voice and copy

Red Clover talks like a senior developer who is good at their job and doesn't need to tell you so: plain, specific, a little dry. One wink per page is the budget. The goal is for a marketing director to think *"these people are creative in a serious way, and they get business"* before they've read a full sentence.

## Who is speaking

| Situation | Write | Don't write |
|---|---|---|
| The business, in headings and meta | "Red Clover", "the studio" | "our team", "our experts", "we at Red Clover" |
| One person doing something (FAQs, the quote page, hand-over) | "I read every brief myself." | "Our team reviews every brief." |
| You and the client together | "We'll agree the scope before any work starts." | "We" meaning staff |
| The bench (contractors) | "a vetted bench", "specialists I've worked with before" | "our developers", "our designers" |

Being small is a feature, stated as a fact and never as an apology. "Small on purpose." is the model line. Don't hide it ("a team of experts") and don't dwell on it ("just me, a humble freelancer").

## Tone rules

- **Specific beats clever.** "Weekly demos on a staging link" beats "Transparent, agile collaboration".
- **Short sentences.** Ledes max two sentences. Card descriptions max two lines at desktop width.
- **No exclamation marks, no emoji, no "passionate", "cutting-edge", "world-class", "solutions", "synergy", "rockstar", "ninja".**
- **No invented numbers.** Don't claim metrics that weren't measured. When there are none, say why ("Client metrics stay with the client").
- **Cheek is allowed, snark isn't.** "Bring the hard one." ✓. "Unlike those other agencies…" ✗. Never punch at competitors or at clients' previous vendors.
- **Plain English on the Fast lane.** No acronyms (CMS, CWV, WCAG) on small-business pages; describe the benefit instead ("You can change the words and photos yourself").

## Casing and punctuation

- Write all source text in **sentence case**, headings included. Display styles and labels are uppercased by CSS, so a CMS editor never types in capitals.
- Button labels: verb first, 1–4 words, no final punctuation ("Request a quote", "Brief a build", "Start a rescue").
- Display headings may end with a full stop when they are statements ("Small on purpose."). Questions keep their "?".
- Use the en dash for ranges (1–3 months, $10k–$25k) and "·" as the separator in meta rows and eyebrows.
- Arrows are content: "→" means "go somewhere", "↗" means "leaves this site", "↓" means "further down this page".

## Microcopy patterns

- **Errors** say what's wrong and how to fix it, in one sentence, no apology: "Enter an email like name@company.com."
- **Helper text** removes anxiety: "A range is enough. 'Not sure yet' is a fine answer."
- **Confirmation** says what happened and what comes next: "Brief received. You'll get a reply with questions or a call slot."
- **Empty states** point to the next action: "No field notes yet. Follow along on Instagram ↗".
- **Links** name the destination, never "click here" or "learn more".

## Approved core lines

| Slot | Copy |
|---|---|
| Home H1 | Precision software. |
| Home lede | Web development, rescue and modernization for marketing and product teams. The person who scopes your project is the person who builds it. |
| Studio H2 | Small on purpose. |
| Studio body | One accountable lead from first call to launch. When a build needs more hands, a vetted bench joins, and you'll always know exactly who is touching your code. |
| Work H2 | Some clients can't be named. The work can. |
| Services lede | Three ways in for teams. One fast lane for small businesses. |
| Fast lane H1 | Your website, sorted. |
| Footer sign-off | Bring the hard one. |
| Agencies link | Agencies: white-label available → |

## Glossary

| Use | Avoid |
|---|---|
| Rescue | Fix-up, firefighting |
| Hand-over | Offboarding, delivery |
| Brief | Ticket, requirements document |
| Fast lane | Budget option, basic package |
| Name withheld | Confidential client, secret project |
| Bench | Staff, team members |
| Field notes | Blog, news |

## Content that must be real before launch

Placeholder prices (`$X,XXX`), the example case study, the "Works with" stack list, work screenshots, field-note photos and the "Booking · Q4" status are stand-ins in the reference screens. Replace every one with real material; never ship a placeholder.


---

# Colour

The palette comes from two places: the clover logo (a pink blossom on green leaves) and the Florida Highwaymen landscape paintings the studio likes (plum dusk skies, ember and gold horizons, lagoon-green water). The logo gives the brand colours. The paintings give the afterglow, which is used only in slivers.

## Roles

| Role | Tokens | Rule |
|---|---|---|
| Ground and ink | `paper`, `ink` | 90% of every page. Ink is plum-tinted black, never `#000`. Paper is warm, never `#fff`. |
| Brand hue | `plum` | The footer, the primary button's hard shadow, the Fast lane tag. Use it big once per page (the footer), small everywhere else. |
| Blossom | `clover`, `clover-soft` | The focus ring, the Fast lane bullet, text selection. Not a text colour on paper (3.2:1). |
| Leaves | `leaf`, `leaf-bright` | The status dot and the logo's leaves. `leaf-bright` replaces `leaf` on ink and plum. |
| Afterglow | `plum` → `clover` → `ember` → `gold` | Decoration only. See the rules below. |
| Water | `lagoon` | Info notices and imagery. Never a fill for UI chrome. |
| Status | `status-ok`, `status-warn`, `status-error`, `status-info` | Always paired with a glyph (✓ ! ✕) and a word. Never colour alone. |

## Surface themes

Surfaces are themes, not colours. Put `data-theme` on a section and every component inside it restyles through the semantic tokens.

- **Paper** (default): `bg` paper, `surface` paper-raised, `text` ink, `border` ink, hard shadows in ink, primary button shadow in plum.
- **Ink** (`data-theme="ink"`): `bg` ink, `surface` ink-soft, `text` paper, `border` paper, hard shadows in plum, primary button is paper on ink with a clover shadow, links in clover-soft.
- **Plum** (`data-theme="plum"`): `bg` plum, `text` paper, muted text plum-mist, `accent`/`focus-ring` gold, links dawn. Footer only.

Rhythm rules:
- At most one ink section per page, never two themed sections back to back except an ink CTA band directly before the plum footer.
- Paper sections are separated by a 3px `border` rule (`.rc-section + .rc-section`). Themed sections need no rule.

## Afterglow rules

The afterglow is the brand's undercurrent: it should feel found, not presented.

- Allowed forms only: a 3px line (`.rc-afterglow`, the active stepper segment), the stepped `shadow-sunset`, and the sun disc in the sun-stop.
- **One afterglow moment per viewport.** If a viewport already has the sun-stop, it gets no sunset shadow.
- `shadow-sunset` belongs to the Fast lane: its service card, its CTA buttons, its recommended package, the small-business choice in the quote form. Nothing else gets it, so small-business visitors learn that the warm-coloured things are for them.
- Never fill a panel, a button or a hero with the gradient. Never put text on it.

## Contrast (WCAG 2.2)

| Pair | Ratio | Passes |
|---|---|---|
| `ink` on `paper` | 15.7 | AAA |
| `text-muted` #564D5A on `paper` | 6.8 | AA body |
| `text-muted` on `paper-sunk` | 5.9 | AA body |
| `plum` on `paper` (links) | 10.4 | AAA |
| White on `plum` | 12.3 | AAA |
| `paper` on `plum` | 10.4 | AAA |
| `plum-mist` on `plum` | 8.1 | AAA |
| `text-muted` #B8AEB9 on `ink` | 8.7 | AAA |
| `clover-soft` on `ink` | 11.2 | AAA |
| `status-error` #A63A14 on `paper` | 5.5 | AA |
| `status-ok` #1F6B4A on `paper` | 5.4 | AA |
| `status-warn` #7A4E00 on `paper` | 6.1 | AA |
| `clover` focus ring on `paper` / `ink` | 3.2 / 4.9 | 3:1 non-text |
| `gold` focus ring on `plum` | 6.8 | 3:1 non-text |
| `clover` text on `paper` | 3.2 | **Fails body text — never use** |

## Don't

- Don't introduce a new hue. If something needs attention, give it weight, a border or position, not a colour.
- Don't tint grey. Neutrals are `ink`, `paper` and their raised and sunk steps.
- Don't use `ember` or `gold` as text on paper.
- Don't recolour the logo except the documented leaf swap on dark surfaces.


---

# Typography

Two families, both open source (SIL OFL), both self-hosted.

- **Archivo** (variable: weight 100–900, width 62–125). Display, headings, body, buttons, wordmark. The width axis is the system's signature: display type runs at `wdth-display` (62) for tall, narrow, poster-like headlines; the wordmark runs at `wdth-wide` (125).
- **JetBrains Mono** (400, 500, 700, 800). Labels, eyebrows, tags, form labels, data, email addresses, the local-time readout. It is the "developer-led" voice, used small.

## Loading

- Self-host the woff2 files in `fonts/`. Subset to Latin; ship `archivo-latin-standard-normal.woff2` and the four mono weights. Load the italic only if a page actually uses it (the current screens don't).
- `font-display: swap`. Preload the Archivo file on every page (it renders the LCP headline).
- Declare the Archivo face with `font-weight: 100 900; font-stretch: 62% 125%;`, and still apply width with `font-variation-settings: "wdth" var(--wdth-…)`. Some build pipelines drop the stretch descriptor; the variation setting always works.
- Give fallbacks a metric override so the swap doesn't shift layout: `@font-face { font-family: "Archivo Fallback"; src: local("Arial Narrow"), local("Arial"); size-adjust: 92%; }` and put it second in the stack. Tune `size-adjust` against the hero H1 before launch.

## Scale

Sizes are fluid against the `site` container (`cqi`). The token value is the maximum.

| Style | Max | Fluid rule | Use |
|---|---|---|---|
| `display-xxl` | 184px | clamp(72px, 13cqi + 30px, 184px) | Home hero H1. Once per site. |
| `display-xl` | 116px | clamp(52px, 8cqi + 20px, 116px) | Interior page H1, footer sign-off |
| `display-l` | 76px | clamp(40px, 5cqi + 20px, 76px) | Section H2 |
| `display-m` | 48px | clamp(32px, 2.5cqi + 22px, 48px) | Sub-section H3, package names, prices |
| `numeral` | 64px | clamp(44px, 2cqi + 36px, 64px) | Outlined sequence numbers |
| `heading-l` | 28px | clamp(22px, 1cqi + 16px, 28px) | Case study sub-heads, form legends |
| `heading-m` | 21px | fixed | Card titles, FAQ questions |
| `heading-s` | 17px | fixed | Small headings in sidebars |
| `body-l` | 21px | clamp(18px, .6cqi + 15px, 21px) | Ledes (muted) |
| `body` | 17px | 16px under 480px | Running text |
| `body-s` | 15px | fixed | Card descriptions, helper text |
| `button-text` | 14px | fixed | Buttons (uppercase, wdth 110, +0.12em) |
| `label` | 12px | fixed | Eyebrows, form labels, meta (mono, uppercase, +0.08em) |
| `label-s` | 10px | fixed | Tags, captions (mono, uppercase, +0.12em) |
| `mono` | 14px | fixed | Emails, data, code |

## Rules

- Display styles are always weight 900, width 62, uppercase, tight leading (0.82–0.9). Never set display type in sentence case or at another width.
- One H1 per page. The home hero is the only `display-xxl`.
- Headings use `text-wrap: balance`; paragraphs `text-wrap: pretty`. Hand-placed `<br>`s are allowed in display headings only when a line break carries meaning ("Precision / software").
- Keep running text within `measure` (64ch) and ledes within ~52ch.
- Mono is never used for paragraphs longer than one line, except code.
- Numerals (`numeral`) are outlined (transparent fill, 1.5px stroke in `border`) and label real sequences only.
- Use `font-variant-numeric: tabular-nums` in tables and prices.
- No italics in UI. No underlines except links.

## The sun-stop

The home H1 and the footer sign-off end with a sun instead of a full stop. Markup:

```html
<h1 class="display-xxl">Precision<br>software<span class="rc-sun" aria-hidden="true"></span><span class="rc-sr">.</span></h1>
```

The sun is 0.22em, sits on the text baseline, is clipped by a 0.045em horizon line, and sinks 0.07em over `dur-ambient` (9s, alternate). Screen readers read the hidden full stop. It never appears anywhere else.


---

# Layout

## Responsive model: container queries

Every page is wrapped in `<div class="rc-site">`, which declares `container: site / inline-size`. All responsive rules are `@container site (min-width: …)`, and fluid type uses `cqi`. This makes components behave the same in a page, a CMS preview pane or a design-review frame. Don't write viewport media queries for layout. Media queries are only for user preferences (`prefers-reduced-motion`, `prefers-contrast`).

| Name | Container width | What changes |
|---|---|---|
| base | < 480px | 4-column grid, `gutter-sm` 20px, `section-y-sm` 64px, body 16px |
| `bp-sm` | ≥ 480px | body 17px |
| `bp-md` | ≥ 768px | 8-column grid, `gutter-md` 32px, cards two-up, steps/facts go horizontal |
| `bp-lg` | ≥ 1024px | 12-column grid, `gutter-lg` 48px, `section-y-lg` 112px, full header nav, hero splits 8/4 |
| `bp-xl` | ≥ 1280px | Service cards four-up, header shows the Fast lane link |

## Grid

- `.rc-container`: max content width `container-max` (1360px) plus gutters, centred.
- `.rc-grid`: 4 / 8 / 12 columns, gap `space-5` (20px), `space-6` (24px) from `bp-lg`. Children span the full width until given `md-span-*` / `lg-span-*` and optionally `lg-start-*`.
- Common splits at `bp-lg`: heading 5 + content 6 starting at column 7 (intro sections); 5 sticky + 7 (work); 4 + 8 (FAQ); 4 / 1 / 7 (form page, via `.rc-formpage`).
- `.rc-stack` (vertical flex, `--stack-gap`) and `.rc-cluster` (wrapping row, `--cluster-gap`) handle everything smaller. Both gap properties are registered as non-inheriting, so nested stacks don't pick up a parent's gap.

## Spacing

4px base scale, `space-1` … `space-32`. Use `gap` on the parent. Don't put margins on children, except `margin-top: auto` to push a card footer down.

| Distance | Token |
|---|---|
| Label to input, chip to chip | `space-2` |
| Title to description inside a card | `space-3` |
| Card padding | `space-5` mobile, `space-6` desktop |
| Heading block to its content | `space-10` (`.rc-head`) |
| Section padding | `section-y-sm` / `section-y-lg` |

## Page skeleton

```
.rc-site
  a.rc-skip  → #main
  header.rc-header (sticky, 3px bottom border, header-h 76px)
  div.rc-sheet (mobile menu, fixed)
  main#main
    section.rc-hero | .rc-pagehead
    [div.rc-ticker]
    section.rc-section × n   (paper sections separated by 3px rules; at most one data-theme="ink")
  footer.rc-footer[data-theme="plum"]
```

- Sections are full-bleed; content sits in `.rc-container` inside them.
- The hero is sized by its content, never `100vh`.
- Anchored headings get `scroll-margin-top: header-h + space-4` so the sticky header doesn't cover them.
- Sticky side columns (`.lg-sticky`) stick at `header-h + space-8`.

## Z-index

`z-raised` 1 · `z-sticky` 20 (header) · `z-sheet` 50 (menu) · `z-toast` 60 · `z-skip` 100. Don't invent other values.


---

# Depth and interaction

Monolith has one physical metaphor: **a block sitting on its own hard shadow.** Hover lifts it, press pushes it down into the shadow. That's the whole depth model. There are no blurred shadows, gradients-as-depth or glassmorphism.

## Edges

| Token | Width | Use |
|---|---|---|
| `bw` | 3px | Anything that is an object: buttons, cards, inputs, images, tables, the header and footer rules, section dividers |
| `bw-thin` | 2px | Tags, eyebrows, arrow-link underlines, checkboxes, chips |
| `bw-hair` | 1px, `rule` colour | Rows inside tables, facts, feature grids and footer columns. Never the only edge of a control. |

Radius is `radius-0` for everything. `radius-round` is for the sun and the status dot only.

## Elevation ladder

| Level | Token | Given to |
|---|---|---|
| 0 | none | Text, rules, ruled lists, feature grids, ghost buttons |
| 1 | `shadow-sm` (3px) | Small buttons, selected chips, the menu button, focused inputs |
| 2 | `shadow-md` (6px) | Cards, work tiles, specimen viewer, stat strip, steps, packages, secondary buttons |
| 2 accent | `shadow-accent` (6px plum) | Primary buttons only |
| 2 sunset | `shadow-sunset` (3 × 3px steps) | Fast lane only |
| 3 | `shadow-lg` (10px) | At most one object per page (the case study lead image) |

Don't stack elevation: a card inside a card loses its shadow. Not everything is a card. Lists of deliverables, facts and FAQs are ruled lists (level 0).

## State model

| State | Buttons and linked cards | Inputs | Chips and choice cards | Text links |
|---|---|---|---|---|
| Rest | shadow at its level | 3px `border`, `surface` fill | 2–3px border, `surface` | `link` colour, 2px underline |
| Hover | translate(−2px, −2px), shadow +2px (`*-hover` tokens); arrows nudge 4px right | — | lift like a card | inverts: `fill-strong` background, `on-fill-strong` text |
| Active (press) | translate by the shadow offset, `shadow-none`, `dur-press` | — | — | — |
| Focus-visible | 3px `focus-ring` outline, 3px offset (in addition to hover) | outline + `shadow-sm` | outline on the visual box | outline |
| Selected / checked | — | — | `fill-strong` fill, ✓ glyph, `shadow-sm` | `aria-current` = inset 3px bottom border (nav) |
| Invalid | — | `status-error` border and 4px error shadow, message below with ✕ | — | — |
| Disabled | diagonal hatch over `surface`, muted text, no shadow, `not-allowed` cursor | same, plus `aria-disabled` | same | not used: remove the link instead |

## Rules

- Hover never changes size, colour of fills (except ghost buttons and text links, which invert), or reveals hidden content.
- Pressing is the only thing that moves an element toward the page. Use the exact shadow offset so the block lands in its shadow (6px for `shadow-md`, 9px for `shadow-sunset`, 3px for `shadow-sm`).
- Touch: every tappable thing has at least a 44px hit area (`touch-min`). Arrow links and the Fast lane link reach it with `min-height`.
- Cursor: `pointer` on everything interactive, `not-allowed` on disabled. No custom cursors.
- Focus is never removed. Mouse clicks don't show the ring (`:focus-visible`), keyboards always do.


---

# Motion

Motion is **mechanical**: things press, wipe, slide and tick. Nothing floats, bounces, fades softly in from nothing, or follows the cursor. The one slow, ambient movement is the sun sinking in the sun-stop, the quiet nod to the paintings.

## Inventory

| Moment | What moves | Duration | Easing |
|---|---|---|---|
| Hover lift | translate −2px, shadow +2px, arrow +4px | `dur-quick` 150ms | `ease-press` |
| Press | translate into the shadow, shadow to none | `dur-press` 90ms | `ease-press` |
| Section reveal | clip-path wipe top → bottom + 18px rise | `dur-reveal` 900ms | `ease-wipe` |
| Specimen viewer | next item slides in from the right, previous slides 25% left | `dur-slide` 550ms, every `dur-specimen` 3.4s | `ease-wipe` |
| Menu sheet | clip-path wipe down from the header | `dur-slide` 550ms | `ease-wipe` |
| Ticker | continuous horizontal scroll, one loop | `dur-marquee` 32s | linear |
| Sun-stop | sun sinks 0.07em and rises again | `dur-ambient` 9s, alternate | `ease-ambient` |
| Toast | rises 16px and fades in | `dur-base` 300ms | `ease-out` |
| Status dot | one soft pulse ring | 2.4s loop | default |

## Rules

- **Readable first.** Nothing is hidden until JavaScript runs. `monolith.js` adds `.rc-js` to `<html>` before any reveal state applies, so without the script everything simply shows.
- **Never animate the hero or anything above the fold on load.** The home H1 is the LCP element; it must paint immediately.
- **Reveal once.** A revealed block stays revealed. Reveal whole blocks (a heading, a card, a grid), never individual words or letters.
- **Reveals are rect-based, not IntersectionObserver.** A `clip-path`-hidden element has no visible area, so IntersectionObserver never reports it. `monolith.js` compares element tops with the scroller's bottom on scroll (rAF-throttled) and unsubscribes when everything has revealed.
- **Anything that moves on its own can be paused.** The ticker pauses on hover and focus-within; the specimen viewer pauses on hover and focus and has manual dots.
- **Reduced motion:** with `prefers-reduced-motion: reduce`, reveals are skipped, the ticker stops and wraps into a static row, the specimen viewer doesn't auto-advance, the sun doesn't sink, and transitions complete instantly. Hover and press still change state, instantly.
- No parallax, scroll-jacking, smooth-scroll overrides, cursor effects or page-transition animations.


---

# Imagery and icons

## Logo

- The mark is the red clover: a pink blossom above three green leaves, beside the wordmark "RED CLOVER" set in the `wordmark` style (Archivo 900, width 125, +0.03em).
- **The official logo file is not part of this system yet.** The reference screens use a simplified placeholder mark drawn inline. Replace it with the official SVG before launch and add it to an asset group here. Never ship the placeholder.
- The mark is built with CSS custom properties so it can adapt: `--bloom-c` (`clover`), `--bloom-hi` (`clover-soft`), `--leaf-c` (`leaf`, or `leaf-bright` on ink and plum).
- Minimum size 20px. Clear space on all sides equal to the blossom's height.
- Don't outline it, rotate it, put it on the afterglow, or recolour the blossom.

## Work screenshots

- Real pages, not device mockups. No phone or laptop bezels, no perspective tilts.
- Crop from the top of the page at 16:10 (`.rc-tile__shot`), export at 2×, serve AVIF with a WebP fallback through `<picture>`, lazy-load everything below the fold, and always set `width` and `height`.
- Framed by a 3px `border` and `shadow-md`. The case study lead image is the one place `shadow-lg` is allowed.
- NDA work: blank out the client's logo and name with flat `ink` bars in the image itself, and tag the tile "Name withheld". Never blur, because blurred logos are still recognisable.
- Component crops for the specimen viewer are rebuilt as live HTML where possible (so they're crisp and themeable), otherwise exported at 2× on `surface`.

## Photography (field notes only)

- Photos appear only in the field-notes grid: the desk, the coast, the whiteboard, the harbour at dusk. Natural light, warm, unposed.
- The person behind the studio may appear occasionally, never as a hero image.
- Square crops, 3px `border`, a `label-s` caption chip on `ink`. No filters, duotones or overlays.
- Source: a curated list refreshed at build time or edited by hand. Don't use a live Instagram embed: it adds third-party script and tracking, and Instagram's Basic Display API was retired in December 2024, so a feed needs the Graph API with a business or creator account.

## Icons

Monolith deliberately has no icon set. Meaning is carried by words and a small glyph vocabulary set in the current font:

| Glyph | Meaning |
|---|---|
| → | Go to another page, submit, continue |
| ↗ | Leaves the site |
| ↓ | Further down this page |
| ← | Back (form steps) |
| ✓ | Done, included, valid, selected |
| ✕ | Error, close |
| ! | Warning |
| + / − | Expand / collapse (FAQ) |
| ■ (`clover` square) | Fast lane |

If a future page needs pictograms (for example a feature comparison), add one outline set drawn at 24px on a 2.5px stroke with square caps and joins, `currentColor`, no fills, and document it here as a new asset group. Never use emoji as icons.


---

# Pages and flows

## Audience routing

About two-thirds of the site serves corporate buyers (digital marketing teams first, then product and sales). The remaining third is a clearly separate **Fast lane** for small businesses and online stores. The Fast lane is signposted, never mixed in: a `rc-fastlane-link` under every hero CTA and in the header from `bp-xl`, the fourth service card (with `shadow-sunset`), and a separate landing page written in plain English.

## Sitemap and URLs

| Page | URL | Template |
|---|---|---|
| Home | `/` | Home |
| Marketing sites & campaign builds | `/services/marketing-sites` | Service |
| Custom web apps & integrations | `/services/web-apps` | Service |
| Rescue, audits & modernization | `/services/rescue` | Service |
| Small business & online stores | `/small-business` | Fast lane |
| Work index | `/work` | Work index |
| Case study | `/work/[slug]` | Case study |
| Studio | `/studio` | Studio |
| White-label for agencies | `/studio#agencies` | Studio section |
| Field notes | `/studio#field-notes` | Studio section |
| Request a quote | `/quote?service=[slug]` | Form |
| Brief received | `/quote/sent` (or the in-page success state) | Form |
| Not found | 404 | Error |

Service slugs, used by the quote form: `marketing-sites`, `web-apps`, `rescue`, `small-business`.

## Section order per template

**Home.** Hero (eyebrow, `display-xxl` with sun-stop, lede, primary CTA, email link, Fast lane link) → Ticker → Studio intro (H2 + lede + stat strip) → Work (specimen viewer + three work tiles) → Services (three cards + Fast lane card, agencies link) → How a project runs (four steps) → Field notes → Footer.

**Service.** Breadcrumb → numeral + `display-xl` H1 + lede + CTA (`/quote?service=…`) → "You'll get on well if" checklist → What's included (ruled feature grid, six items) → How a build runs (ink section: steps + "Works with" tags) → Related work (two tiles) → FAQ (four) → CTA band (ink) → Footer.

**Fast lane.** Breadcrumb → "Fast lane" tag + `display-xl` H1 + lede + Fast lane CTA → How it works (three steps) → Packages (three, the recommended one with `shadow-sunset`) → Every site includes (checklist) → Fair questions (FAQ) → CTA band (ink) → Footer. No acronyms anywhere on this page.

**Case study.** Breadcrumb → tags (sector, "Name withheld") + `display-xl` H1 + lede → facts strip → lead image (`shadow-lg`) → sticky in-page index + body (brief, what was stuck, what changed, hand-over) with a notice when metrics can't be shared → next case (ink) → Footer.

**Studio.** `display-xl` "Small on purpose." → How the studio works (six principles) → The bench (ink section + notice) → Location strip (coordinates, live local time, status, afterglow rule) → Field notes → Footer.

**Form.** Intro (breadcrumb, `display-l` H1, lede) and "What happens next" on the left; the stepped form on the right. On mobile: intro, form, then "What happens next".

**404.** Eyebrow "Error 404", `display-xl` "Nothing here", a blameless sentence, three ways out, and a small table of popular pages.

## Quote form

Four steps: **Service → Project → Details → Contact**, shown by `rc-stepper` (the current segment carries the afterglow, done segments are `fill-strong`).

| Step | Fields | Required |
|---|---|---|
| Service | `service` radio cards (4) | yes |
| Project | `company` text · `role` chips (Marketing, Product, Sales, Founder / owner, Other) · `when` chips (ASAP, 1–3 months, 3–6 months, Flexible) · `budget` select (Under $10k, $10k–$25k, $25k–$50k, $50k+, Not sure yet; CAD) | company, budget |
| Details | `what` textarea (min 20 chars) · `links` text · files (20 MB total) | what |
| Contact | `name` · `email` (type email) · `phone` (optional) · consent checkbox | name, email, consent |

Behaviour:
- **Prefill.** `?service=<slug>` (or `data-rc-prefill` on the form) selects the matching card and shows an info notice: "You came from ___. Change it if that's not right." Every service CTA links with its slug.
- **Validation** runs when the visitor tries to leave a step, not on every keystroke. Invalid fields get `aria-invalid="true"`, the error message (from `data-rc-error`) goes into the element named last in `aria-describedby`, and focus moves to the first invalid field. The error clears as soon as the field becomes valid.
- A visually hidden live region announces "Step 2 of 4: Project" on every step change; focus moves to the step's legend.
- **Without JavaScript** the form is one long page with a single submit button, which still works.
- **On success**, the form is replaced by an `rc-notice--ok` "Brief received." panel, focus moves to its heading, and a toast confirms "Brief sent". Server-side: send to the studio inbox, send the visitor a plain-text copy, and store nothing beyond what the consent line says.
- Fast lane visitors get the same form. The small-business choice card uses `shadow-sunset` when selected. A later iteration can branch the Project step into plainer questions for this path.

## Metadata

- Title pattern: `Page name · Red Clover Software` (home: `Red Clover Software · Precision software`).
- Descriptions reuse the page lede.
- Open Graph image: 1200 × 630 on `paper`, the page H1 in `display-xl`, the wordmark bottom-left, and one 6px afterglow line along the bottom edge.
- Canonical URLs without query strings (`/quote`, not `/quote?service=…`).

## Analytics events (if used)

`quote_start` (first interaction), `quote_step` (`{step, service}`), `quote_submit` (`{service, budget}`), `fastlane_click` (`{from}`), `email_copy`. Use a privacy-friendly, cookieless tool, so no consent banner is needed and the no-bloat promise holds.


---

# Engineering handbook

This section is for the developer implementing the site. It's stack-agnostic. The reference build is plain HTML, CSS and one script, and maps cleanly onto Astro, Eleventy or Next.js (static export) with partials or components per card.

## Files

```
tokens.json          source of truth (edit here)
tokens.css           generated custom properties: never hand-edit
monolith.css         component stylesheet  (= components/bundle.css here)
monolith.js          behaviours, window.Monolith  (= components/bundle.js here)
fonts/*.woff2        Archivo variable + JetBrains Mono 400/500/700/800
```

Generate `tokens.css` at build time. Colour and shadow tokens are written under `:root, [data-theme="paper"]`, re-declared under `[data-theme="ink"]` and `[data-theme="plum"]`; spacing, radius, border widths, sizes, durations, easings, z-index and font widths go under `:root`. Aliases such as `{paper}` become `var(--paper)`. Composite values the token format can't express (`--afterglow`, `--afterglow-v`, `--hatch`) are defined at the top of `monolith.css` from colour tokens.

## CSS architecture

- Cascade layers, in order: `rc-base` (reset scoped to `.rc-site`, type styles), `rc-layout` (container, grid, stack, cluster), `rc-components`, `rc-utilities`. Put page-specific overrides in an unlayered stylesheet after these, so they win without `!important`.
- Naming: `rc-block`, `rc-block__part`, `rc-block--modifier`. State lives in attributes (`[aria-current]`, `[aria-invalid]`, `[data-open]`, `[data-state]`, `:checked`), not classes.
- Component CSS reads semantic tokens only. A raw hex or px value that should be a token fails review. Exception: 1–2px optical nudges.
- Responsive = `@container site (min-width: …)`. The `.rc-site` wrapper is mandatory.
- `--stack-gap` and `--cluster-gap` are registered with `@property` as non-inheriting. Keep it that way, or nested stacks inherit their parent's gap.
- `[hidden]` is forced to `display: none !important` inside `.rc-site`, because components set `display` on elements the script shows and hides.
- Browser support: the last two versions of Chrome, Edge, Safari and Firefox (container queries, `cqi`, `@layer`, `@property` and `:focus-visible` are all baseline). No IE or legacy Edge.

## JavaScript API (`window.Monolith`)

`Monolith.init(root = document, { scroller = window, toastRoot })` binds every behaviour inside `root`. Call it once per page (or once per client-side route root).

| Attribute | Behaviour |
|---|---|
| `data-rc-menu` + `aria-controls="<sheet id>"` | Opens the `.rc-sheet` (sets `data-open`, `aria-expanded`), focuses the first link. Esc, links and `data-rc-menu-close` close it and return focus. |
| `data-rc-reveal` | Wipe-in on first scroll into view (rect-based). Skipped under reduced motion. |
| `data-rc-specimen` | Specimen viewer: builds dots into `[data-rc-specimen-dots]`, updates `[data-rc-specimen-label]` / `[data-rc-specimen-count]`, auto-advances every `--dur-specimen`, pauses on hover and focus. Items need `data-name`. |
| `data-rc-clock` | Writes the current `America/Halifax` time (for example "14:32 ADT") every 30s. |
| `data-rc-copy="text"` | Copies to the clipboard; the label flips to "Copied" (or "Select it" if the clipboard is refused). |
| `data-rc-filedrop="<list id>"` on a label wrapping `input[type=file]` | Drag highlight (`data-over`) and a file list with sizes. |
| `form[data-rc-steps]` with `[data-rc-step="Name"]` fieldsets, `[data-rc-progress] li`, `[data-rc-next]`, `[data-rc-back]`, `[data-rc-submit]`, `[data-rc-step-status]`, `[data-rc-done]` | Multi-step form with per-step validation, live-region announcements, a success panel and a toast. |
| `form[data-rc-prefill="slug"]` + `[data-rc-prefill-note]` / `[data-rc-prefill-name]` | Pre-selects `input[name=service][value=slug]` from `?service=` (wins) or the attribute. |

`Monolith.toast(message, { root })` appends to a polite live region. `Monolith.prefill(form, slug)` re-runs the prefill, for example after client-side navigation.

Every behaviour is progressive: the markup works without the script (the menu falls back to the footer navigation, the form to one long page).

## Performance budget (per page, mobile, 4G)

| Metric | Budget |
|---|---|
| LCP | ≤ 1.8s (the H1 is the LCP element, so the font preload matters) |
| CLS | ≤ 0.02 (fallback metrics, image dimensions, no late-injected banners) |
| INP | ≤ 150ms |
| JavaScript | ≤ 10 KB gzipped of first-party script; zero third-party on marketing pages |
| CSS | ≤ 25 KB gzipped |
| Fonts | ≤ 160 KB total, two files preloaded at most |
| Images | AVIF/WebP, lazy below the fold, `width`/`height` always set |
| Lighthouse | ≥ 95 in all four categories on every template |

## Accessibility checklist (WCAG 2.2 AA)

- One `h1` per page, no skipped heading levels, landmarks (`header`, `nav[aria-label]`, `main#main`, `footer`), and a skip link as the first focusable element.
- Every text pair meets the contrast table in Colour; the focus ring is ≥ 3:1 on every surface.
- All functionality works by keyboard in a logical order. The menu sheet is a `role="dialog"` with `aria-modal`, Esc closes it, and focus returns to the trigger.
- Decorative elements (`rc-sun`, ticker, outlined numerals that repeat a heading) are `aria-hidden="true"`. The ticker content also exists as real links elsewhere on the page.
- Form fields have visible labels, groups use `fieldset`/`legend`, errors are linked with `aria-describedby` and announced, and nothing relies on colour alone (✓ ✕ ! plus words).
- Targets ≥ 44 × 44px (`touch-min`). Content reflows at 320px wide and at 400% zoom without horizontal scrolling.
- `prefers-reduced-motion` honoured as described in Motion.
- Test with VoiceOver (Safari) and NVDA (Firefox) on the home page and the quote form before launch.

## Content model (CMS)

- **Service:** title, slug, numeral, lede, fit checklist (3–5), deliverables (6: title and description), steps (reference the shared four), stack tags, related case studies (2), FAQ (question/answer × 3–5), CTA label.
- **Case study:** title, slug, sector, "name withheld" flag, lede, facts (sector, scope, stack, timeline, team), lead image, sections (brief, what was stuck, what changed as a list, hand-over), optional metrics-note toggle, specimens (0–3), next case.
- **Package:** name, description, price (number, CAD), price unit (fixed / month), features (3–6), recommended flag.
- **Field note:** image, alt text, caption (≤ 3 words), link.
- **Site settings:** booking status text, email address, social links.

## Definition of done (per template)

1. Matches the reference screen at 390, 834 and 1440 container widths.
2. Uses only tokens, with no new colours, shadows or radii.
3. Works without JavaScript and with reduced motion.
4. Passes the accessibility checklist with a keyboard and one screen reader.
5. Meets the performance budget on a throttled mobile run.
6. No placeholder content remains: logo, prices, screenshots, photos, stack list, booking status.


---

# Components


---

## Afterglow

The sunset gradient (`plum` → `clover` → `ember` → `gold`) as a 3px rule. It's the brand's undercurrent and appears in slivers only.

## Markup
```html
<hr class="rc-afterglow">
```

## Where the afterglow may appear
- `.rc-afterglow`: one rule per page at most (the Studio location strip, the menu sheet).
- The active segment of `rc-stepper`.
- `shadow-sunset` on Fast lane objects (see ServiceCard, PackageCard, Button).
- The sun-stop disc.

## Don't
- Fill panels, buttons, text or backgrounds with it.
- Show two afterglow moments in one viewport.
- Rebuild it with other colours. The gradient is defined once as `--afterglow` in `monolith.css`.


---

## Breadcrumb

A slash-separated trail at the top of every interior page head.

## Markup
```html
<nav class="rc-breadcrumb" aria-label="Breadcrumb"><ol><li><a href="/">Home</a></li><li><a href="/services">Services</a></li><li aria-current="page">Marketing sites</li></ol></nav>
```

## Rules
Mono `label` style. Links carry a 2px underline, and the current page is muted and not a link. Two to four levels. Not used on the home page.


---

## Button

A block that sits on a hard shadow, lifts on hover and presses into its shadow. Every call to action is an `rc-btn`.

## Markup
```html
<a href="/quote" class="rc-btn rc-btn--primary rc-btn--lg">Request a quote <span class="rc-arrow" aria-hidden="true">→</span></a>
<button type="button" class="rc-btn">See the work</button>
```

## Variants
| Class | Look | Use |
|---|---|---|
| `rc-btn--primary` | `fill-strong` block, `shadow-accent` (plum on paper) | The one main action per view |
| (default) | `surface` block, 3px border, `shadow-md` | Secondary actions |
| `rc-btn--fastlane` | `surface` block with `shadow-sunset` | Fast lane CTAs only |
| `rc-btn--ghost` | Border only, inverts on hover | "Back", tertiary actions |
| `rc-btn--sm` / `--lg` | `control-sm` 40px / `control-lg` 60px | Header CTA / hero and form submit |
| `rc-btn--block` | Full width, label left, arrow right | Mobile CTAs, card footers |

## States
Hover: translate(−2px, −2px), shadow +2px, arrow +4px. Active: translate by the shadow offset, `shadow-none`, `dur-press`. Focus: 3px `focus-ring`, 3px offset. Disabled (`disabled` or `aria-disabled="true"`): diagonal hatch, muted text, no shadow.

## Rules
- Labels: verb first, 1–4 words, sentence case in source (CSS uppercases). Add `<span class="rc-arrow" aria-hidden="true">→</span>` only when the button navigates.
- One primary button per viewport. Never two sunset buttons in one viewport.
- Use `<a>` for navigation and `<button>` for actions. Never a `div`.


---

## CaseFacts

The facts strip under a case study headline: sector, scope, stack, timeline and team.

## Markup
```html
<dl class="rc-facts" style="--facts:5"><div><dt>Sector</dt><dd>Retail</dd></div><div><dt>Scope</dt><dd>Theme rebuild, CMS</dd></div><div><dt>Stack</dt><dd>Shopify, custom theme</dd></div><div><dt>Timeline</dt><dd>11 weeks</dd></div><div><dt>Team</dt><dd>Lead dev + 1 bench designer</dd></div></dl>
```

## Rules
Five facts, always in this order. "Team" says honestly who worked on it ("Lead dev + 1 bench designer"). Horizontal from `bp-md` (`--facts` sets the column count), stacked below.


---

## Checkbox

A 24px square checkbox with a ✓, for consent and single opt-ins.

## Markup
```html
<label class="rc-check"><input type="checkbox" name="consent" required><span>Keep my details to reply to this brief. Nothing else, no newsletter.</span></label>
```

## Rules
The label says exactly what's being agreed to. Never pre-check consent. Use Chips for multiple choices.


---

## Checklist

A list whose bullets are 22px bordered boxes with a ✓. Used for fit criteria, what's included, and package features.

## Markup
```html
<ul class="rc-checklist body-l"><li>You have a launch date and not enough hands.</li> …</ul>
```

## Rules
Items are full sentences for fit lists and fragments for package features. Three to six items. Size follows the text class on the list (`body-l`, `body`, `body-s`). The ✓ is decorative CSS content, so the text alone must carry the meaning.


---

## Chips

Radio or checkbox options drawn as bordered chips. The selected chip fills with `fill-strong`, gains a ✓ and lifts onto `shadow-sm`.

## Markup
```html
<fieldset class="rc-field"><legend class="rc-label">Your role</legend>
  <div class="rc-chips">
    <label class="rc-chip"><input type="radio" name="role" value="marketing" checked><span>Marketing</span></label> …
  </div></fieldset>
```

## Rules
Two to six short options (one or two words). The native input sits invisibly over the chip, so keyboard, form and screen-reader behaviour stay native. Every chip is at least 44px tall. Group with `fieldset`/`legend`.


---

## ChoiceCard

A large radio option with a title and a one-line description, used for the service choice in the quote form. The small-business option gets `shadow-sunset` when checked.

## Markup
```html
<label class="rc-choice"><input type="radio" name="service" value="marketing-sites" required><span class="rc-choice__box"><span class="heading-m">Marketing sites &amp; campaign builds</span><p>Landing pages, CMS, martech.</p></span></label>
```

## Rules
Two columns from `bp-md`. The square marker fills with `fill-strong` (inset ring) when checked. Hover lifts like a card. The `value` matches the service slug so `?service=` prefill works. `rc-choice--fastlane` goes on the small-business option only.


---

## CtaBand

A closing call to action on an ink section: a `display-l` statement on the left, supporting line and button on the right.

## Markup
```html
<section class="rc-section" data-theme="ink"><div class="rc-container rc-cta-band">
  <h2 class="display-l">Launch date already set? Good.</h2>
  <div class="rc-stack"><p class="body-l">Send the brief with the date on it.</p><a class="rc-btn rc-btn--primary rc-btn--lg rc-btn--block" href="/quote?service=marketing-sites">Brief a build <span class="rc-arrow" aria-hidden="true">→</span></a></div>
</div></section>
```

## Rules
Used as the last section before the footer on service and Fast lane pages. This is the one allowed pairing of two themed sections back to back (ink, then plum). On the Fast lane page the button is `rc-btn--fastlane`.


---

## Faq

An accordion built on native `<details>`, with a square +/− toggle. It needs no JavaScript.

## Markup
```html
<div class="rc-faq">
<details name="faq" open><summary>Can you work inside our brand guidelines and design system?</summary><p class="rc-faq__a">Yes. That’s the default. If you don’t have a component library yet, I’ll build the pieces the campaign needs so they can be reused.</p></details>
<details name="faq"><summary>Do you work alongside our in-house team or another agency?</summary><p class="rc-faq__a">Often. I’m used to joining a Slack channel, a sprint board and someone else’s repo on day one.</p></details>
<details name="faq"><summary>Who owns the code?</summary><p class="rc-faq__a">You do, from the first commit.</p></details>
</div>
```

## Rules
- Give every `<details>` in a group the same `name` so only one is open at a time (native exclusive accordions). The first item may start `open`.
- Three to five questions per page, phrased as the visitor would ask them. Answers are two sentences at most, in the first person.
- Answers are muted `body`, within `measure`.


---

## FeatureGrid

A ruled grid of deliverables or principles: title and one sentence each, separated by hairlines. Not cards, so it stays at elevation 0.

## Markup
```html
<div class="rc-features">
<div><h3 class="heading-m">Landing pages &amp; microsites</h3><p class="body-s">Campaign pages built from your design system, or a lean one made for the job.</p></div>
<div><h3 class="heading-m">CMS builds</h3><p class="body-s">Structured content your team can edit safely.</p></div>
<div><h3 class="heading-m">Martech integrations</h3><p class="body-s">CRM, marketing automation, analytics and consent, wired in and tested.</p></div>
<div><h3 class="heading-m">Performance</h3><p class="body-s">Core Web Vitals budgets set at kickoff.</p></div>
<div><h3 class="heading-m">Accessibility</h3><p class="body-s">Built to WCAG 2.2 AA, tested with a keyboard and a screen reader.</p></div>
<div><h3 class="heading-m">Hand-over</h3><p class="body-s">Documentation, a recorded walkthrough, a support window agreed up front.</p></div>
</div>
```

## Rules
Six items (four or eight also work). One column, two from `bp-md`, three from `bp-lg`. 3px top rule, hairline between rows. Use it for "What's included" and "How the studio works". Never add icons.


---

## FieldNotes

A square photo grid from the studio's Instagram: the human side of the studio, kept small.

## Markup
```html
<div class="rc-notes"><a href="https://instagram.com/p/…"><img src="…" alt="Harbour at dusk from the studio" width="600" height="600" loading="lazy"><span class="label-s">Harbour, 7:40pm</span></a> …</div>
```

## Rules
- Four tiles on Home, eight on Studio. Two columns, four from `bp-md`.
- Images are curated at build time, not a live embed. Every tile needs alt text and a short caption chip (three words or fewer).
- Hover zooms the photo 4% inside its frame. That's the only image zoom in the system.
- The tiles in these previews are placeholders.


---

## FileDrop

A dashed drop zone wrapping a native file input, with a file list underneath.

## Markup
```html
<label class="rc-filedrop" data-rc-filedrop="q-files"><input type="file" multiple aria-label="Attach files"><span class="heading-s">Drop files or browse</span><span class="rc-help">Briefs, screenshots, brand guidelines. 20 MB max.</span></label>
<ul class="rc-filelist" id="q-files"></ul>
```

## Rules
The whole zone is the native input, so it's keyboard and screen-reader accessible. Dragging over sets `data-over` (sunk fill). State the size limit in the helper text and enforce it on the server too.


---

## FormPage

The layout for form pages: intro and "What happens next" in a narrow column, the form in a wide one.

## Markup
```html
<div class="rc-container rc-formpage">
  <div class="rc-formpage__intro">breadcrumb · h1.display-l · lede</div>
  <aside class="rc-formpage__aside">What happens next (Ledger) · email alternative</aside>
  <div class="rc-formpage__form">FormStepper + form</div>
</div>
```

## Rules
Desktop grid is 4 / 1 / 7 with areas "intro · form" / "aside · form". On mobile the order is intro, form, aside, so the form comes before the reassurance copy. Always offer the plain email address as an alternative.


---

## FormStepper

The segmented progress bar for multi-step forms: done segments are `fill-strong`, the current segment carries the afterglow, and future segments are empty.

## Markup
```html
<ol class="rc-stepper" data-rc-progress aria-label="Progress" role="list"><li>Service</li><li>Project</li><li>Details</li><li>Contact</li></ol>
<p class="rc-sr" aria-live="polite" data-rc-step-status></p>
<form data-rc-steps data-rc-prefill="marketing-sites" novalidate>
  <fieldset data-rc-step="Service">…</fieldset> …
  <div class="rc-form-actions"><button type="button" class="rc-btn rc-btn--ghost" data-rc-back hidden>← Back</button>
    <button type="button" class="rc-btn rc-btn--primary rc-btn--lg" data-rc-next hidden>Next →</button>
    <button type="submit" class="rc-btn rc-btn--primary rc-btn--lg" data-rc-submit>Send brief →</button></div>
</form>
<div class="rc-notice rc-notice--ok" data-rc-done hidden>…</div>
```

## Behaviour (`form[data-rc-steps]`)
Shows one `[data-rc-step]` at a time and marks `aria-current="step"`, validates the current step before moving on, announces "Step n of N: Name" in the live region, moves focus to the step's legend, swaps Next and Submit on the last step, and on submit shows `[data-rc-done]` plus a toast. Without JavaScript all steps show at once with one submit button, which is why the step fieldsets carry no `hidden` in the markup.

## Rules
Three to five steps, each named in one word. Captions are `label-s`. Never put the afterglow on a done segment.


---

## Hero

The home page opener: eyebrow, the `display-xxl` headline with the sun-stop, and an aside with the lede, the primary CTA, an email link and the Fast lane link.

## Markup
```html
<section class="rc-hero"><div class="rc-container rc-hero__grid">
  <span class="rc-eyebrow">Developer-led studio · South Shore, Nova Scotia</span>
  <h1 class="display-xxl rc-hero__title">Precision<br>software<span class="rc-sun" aria-hidden="true"></span><span class="rc-sr">.</span></h1>
  <div class="rc-hero__aside">
    <p class="body-l">Web development, rescue and modernization for marketing and product teams. The person who scopes your project is the person who builds it.</p>
    <a href="#" class="rc-btn rc-btn--primary rc-btn--lg rc-btn--block">Request a quote <span class="rc-arrow" aria-hidden="true">→</span></a>
    <div class="rc-cluster" style="--cluster-gap:24px"><a href="#" class="rc-arrowlink">Email instead →</a><a href="#" class="rc-fastlane-link">Small business? Fast lane</a></div>
  </div>
</div></section>
```

## Layout
Stacked below `bp-lg`. From `bp-lg` it's an 8/4 split with the aside bottom-aligned to the headline. Padding `space-10`/`space-16`, then `space-16`/`space-20` from `bp-lg`. Sized by its content, never `100vh`.

## Rules
- The H1 is the LCP element: no entrance animation, and the font is preloaded.
- `white-space: nowrap` on the title. Line breaks are authored ("Precision / software").
- Used once, on the home page. Interior pages use PageHead.


---

## Layout

The layout primitives: `.rc-site` (the size container), `.rc-container`, `.rc-section`, the 4/8/12 `.rc-grid` with span utilities, `.rc-stack`, `.rc-cluster`, `.rc-head` and `.rc-formpage`.

## Markup
```html
<div class="rc-site">
  <section class="rc-section"><div class="rc-container rc-grid">
    <h2 class="display-l lg-span-5">Small on purpose.</h2>
    <div class="lg-span-6 lg-start-7 rc-stack" style="--stack-gap:28px">…</div>
  </div></section>
</div>
```

## Rules
- Spans: `md-span-{3,4,5,8}`, `lg-span-{3,4,5,6,7,8,12}`, `lg-start-{5,6,7,8}`. Below a breakpoint, children span the full width.
- `lg-sticky` sticks a side column under the header.
- `--stack-gap` and `--cluster-gap` don't inherit, so set them on the element that uses them.
- Paper sections that follow each other get a 3px rule automatically. Themed sections don't.


---

## Ledger

Rows between 3px rules: a key on the left, a value on the right. Used for "What happens next", checkout lines and the in-page index on case studies.

## Markup
```html
<ol class="rc-ledger" role="list"><li><span>I read every brief myself.</span><span class="label">01</span></li> …</ol>
```

## Rules
`dt`/`.k` in mono `label`, `dd`/`.v` right-aligned at weight 800. Use `<dl>` for key/value data and `<ol>`/`<ul>` for lists. Keep values short, and use tabular numbers for money.


---

## Links

Three kinds of link: the inline text link (`rc-link`), the standalone arrow link (`rc-arrowlink`), and the Fast lane link (`rc-fastlane-link`) with its clover-square bullet.

## Markup
```html
<p>Rather email? <a class="rc-link" href="mailto:…">frontdesk@redcloversoftware.ca</a></p>
<a href="/work" class="rc-arrowlink">All work →</a>
<a href="/small-business" class="rc-fastlane-link">Small business? Fast lane</a>
```

## Rules
- `rc-link`: `link` colour with a 2px underline at a 3px offset. On hover it inverts (`fill-strong` background).
- `rc-arrowlink`: mono 13px, 2px bottom border, at least `touch-min` tall. The glyph is part of the label: → for internal pages, ↗ for external, ↓ for further down the page.
- `rc-fastlane-link`: appears under every hero CTA and in the header from `bp-xl`. It's the Fast lane's signpost, so don't use the clover square for anything else.
- Link text names the destination. Never "click here" or "learn more".


---

## MenuSheet

The full-screen mobile menu. It wipes down over the page from the header and lists the four destinations at `display` size.

## Markup
```html
<button class="rc-menu-btn" data-rc-menu aria-expanded="false" aria-controls="site-menu">Menu</button>
<div class="rc-sheet" id="site-menu" role="dialog" aria-modal="true" aria-label="Menu">
  <div class="rc-sheet__top">…brand… <button class="rc-btn rc-btn--sm" data-rc-menu-close>Close ✕</button></div>
  <nav aria-label="Menu"><a href="/services"><span>Services</span><small class="label">01</small></a> …</nav>
  <div class="rc-sheet__foot">…Fast lane link… …primary CTA…</div>
</div>
```

## Behaviour
`Monolith.init` wires the button: open sets `data-open` and `aria-expanded="true"` and focuses the first link. Esc, any link, or `data-rc-menu-close` closes it and returns focus to the button. Opening is a `clip-path` wipe over `dur-slide` with `ease-wipe`; under reduced motion it's instant.

## Rules
The numbers mark the order of the list, not a process, so they stay `label`-sized and muted. Keep the same four items as the desktop nav, plus the two footer actions.


---

## Notice

A bordered box with a label tab in its top-left corner. Used for asides, explanations, prefill notices and success states.

## Markup
```html
<div class="rc-notice rc-notice--info"><span class="rc-notice__tab">Why no numbers</span><p class="body-s">Client metrics stay with the client.</p></div>
```

## Variants
Default (tab in `fill-strong`), `--info` (`status-info`), `--ok` (`status-ok`, success panels), `--error` (border and tab in `status-error`, form error summaries).

## Rules
The tab is two or three words. Content is one or two sentences, plus an optional arrow link. Not for marketing claims.


---

## PackageCard

A fixed-price package for the Fast lane: name, one-line description, price, features and a choose button. The recommended package carries `shadow-sunset` and a tab.

## Markup
```html
<article class="rc-package rc-package--recommended"><span class="rc-tag rc-tag--accent rc-card__lane">Most asked for</span><div class="rc-package__head"><h3 class="display-m">Online store</h3><p class="body-s muted">Sell online with a store that’s fast on phones.</p><div class="rc-package__price"><b>$X,XXX</b><span class="label">fixed</span></div></div><ul class="rc-checklist body-s"><li>Everything in Starter</li><li>Payments, shipping and taxes</li><li>An hour of training, recorded</li></ul><div class="rc-package__foot"><a href="#" class="rc-btn rc-btn--primary rc-btn--block">Choose store <span class="rc-arrow" aria-hidden="true">→</span></a></div></article>
```

## Rules
- Three packages at most. One recommended ("Most asked for" means it's based on real demand, so never write "Best value").
- Prices come from the CMS as numbers, rendered with `tabular-nums` in CAD, with the unit ("fixed", "/ month") beside them. The screens show placeholders (`$X,XXX`) that must be replaced.
- Plain-language features only. No acronyms on Fast lane pages.


---

## PageHead

The opener for interior pages: breadcrumb, optional numeral or tag, a `display-xl` H1, a lede and the page's CTA.

## Markup
```html
<div class="rc-container"><div class="rc-pagehead">
  <nav class="rc-breadcrumb" aria-label="Breadcrumb"><ol><li><a href="#">Home</a></li><li><a href="#">Services</a></li><li aria-current="page">Marketing sites</li></ol></nav>
  <span class="numeral" aria-hidden="true">01</span>
  <h1 class="display-xl">Marketing sites &amp; campaign builds</h1>
  <p class="body-l rc-pagehead__lede">For marketing teams who need it live on launch day, on brand, and editable without filing a ticket.</p>
  <div class="rc-cluster" style="--cluster-gap:24px"><a href="#" class="rc-btn rc-btn--primary rc-btn--lg">Brief a build <span class="rc-arrow" aria-hidden="true">→</span></a><a href="#" class="rc-arrowlink">See related work →</a></div>
</div></div>
```

## Variants
- Service pages: the service's numeral (`01`–`03`) above the H1.
- Fast lane: `rc-tag--accent` "Fast lane" above the H1, CTA uses `rc-btn--fastlane`.
- Case study: sector and "Name withheld" tags, followed by CaseFacts.
- Studio, 404: no CTA row, or a CTA row of ways out.

## Rules
Lede ≤ 52ch. The CTA deep-links to `/quote?service=<slug>` on service pages.


---

## ProcessSteps

A bordered strip of numbered steps, used for real sequences only: how a project runs, and how the Fast lane works.

## Markup
```html
<ol class="rc-steps" role="list">
<li><h3 class="heading-m">Call</h3><p>Thirty minutes on what’s stuck and what done looks like. Free, no deck.</p></li>
<li><h3 class="heading-m">Scope</h3><p>A written brief and a fixed quote. You know the price before any work starts.</p></li>
<li><h3 class="heading-m">Build</h3><p>Weekly demos on a staging link. Questions answered by the person writing the code.</p></li>
<li><h3 class="heading-m">Hand-over</h3><p>Docs, a walkthrough and a support window agreed up front. Your repo, your accounts.</p></li>
</ol>
```

## Rules
- Numbers are generated by a CSS counter as outlined numerals. Don't type them.
- `--steps` sets the column count from `bp-md` (default 4; the Fast lane uses 3). Stacked on mobile.
- Step titles are one or two words. Descriptions are one or two sentences and promise only what's always true.


---

## ServiceCard

A linked card for a top-level service: outlined numeral, title, two-line description, a mono CTA line and a square arrow box. The Fast lane variant carries `shadow-sunset` and a "Fast lane" tab.

## Markup
```html
<a href="#" class="rc-card"><span class="numeral" aria-hidden="true">01</span><h3 class="heading-m">Marketing sites &amp; campaign builds</h3><p class="body-s">Landing pages, CMS builds and martech integrations that ship on launch day and stay on brand.</p><span class="rc-card__cta">Brief a build</span><span class="rc-card__arrow" aria-hidden="true">→</span></a>
<a href="#" class="rc-card rc-card--fastlane"><span class="rc-tag rc-tag--accent rc-card__lane">Fast lane</span><span class="numeral" aria-hidden="true">04</span><h3 class="heading-m">E-commerce &amp; business websites</h3><p class="body-s">For small businesses: fast, accessible sites and stores at a fixed, honest price. Plain language, no jargon.</p><span class="rc-card__cta">Take the fast lane</span><span class="rc-card__arrow" aria-hidden="true">→</span></a>
```

## Rules
- Always four on the home page: three corporate services, then the Fast lane last (`rc-cards--4`: one column, two from `bp-md`, four from `bp-xl`).
- The whole card is the link. Keep one `<a>` and no nested interactive elements.
- The numeral is `aria-hidden` (order is visual). The title is the accessible name.
- The Fast lane card's difference is deliberately subtle: the stepped sunset shadow and the tab, not a full colour fill.
- The CTA line uses the service's own verb: "Brief a build", "Scope a project", "Start a rescue", "Take the fast lane".


---

## SiteFooter

The plum footer: the sign-off with the sun-stop, the contact block (status, copyable email, quote CTA), four link columns including live local time, and the legal row.

## Markup
```html
<footer class="rc-footer" data-theme="plum">
  <div class="rc-container">
    <div class="rc-footer__sign"> <p class="display-xl">Bring the<br>hard one<span class="rc-sun" aria-hidden="true"></span><span class="rc-sr">.</span></p>
      <div class="rc-footer__contact"> rc-status · rc-mailbox (with data-rc-copy) · rc-btn--primary </div></div>
    <div class="rc-footer__cols"> 4 × (h2.label + ul) </div>
    <div class="rc-footer__meta"> © line · legal links </div>
  </div>
</footer>
```

## Rules
- The only place `data-theme="plum"` is used. On plum, `fill-strong` is paper, so the primary button reads paper-on-plum with an ink shadow.
- The email is shown as selectable text with a Copy button, because `mailto:` isn't reliable for every visitor.
- `data-rc-clock` shows `America/Halifax` time, a quiet human signal. Keep "Working across time zones" beside it.
- The sign-off copy is fixed: "Bring the hard one."


---

## SiteHeader

The sticky site header: wordmark, primary nav, the Fast lane link, the quote CTA, and the menu button below `bp-lg`.

## Markup
```html
<a class="rc-skip" href="#main">Skip to content</a>
<header class="rc-header"><div class="rc-container rc-header__bar">
  <a href="#" class="rc-brand" aria-label="Red Clover Software, home"><svg class="rc-mark" aria-hidden="true"><use href="#rc-mark"/></svg><span class="wordmark">Red Clover</span></a>
  <nav class="rc-nav" aria-label="Primary"><ul><li><a href="#" aria-current="page">Services</a></li><li><a href="#">Work</a></li><li><a href="#">Studio</a></li><li><a href="#">Field notes</a></li></ul></nav>
  <div class="rc-header__actions"><a href="#" class="rc-fastlane-link">Small business?</a><a href="#" class="rc-btn rc-btn--primary rc-btn--sm">Request a quote</a><button class="rc-menu-btn" data-rc-menu aria-expanded="false" aria-controls="sheet">Menu</button></div>
</div></header>
```

## Behaviour by container width
- < 1024px: wordmark + `Menu` button (opens MenuSheet).
- ≥ 1024px: nav links + "Request a quote" (`rc-btn--sm`), menu button hidden.
- ≥ 1280px: adds the "Small business?" Fast lane link.

## Rules
- Height `header-h` (76px), `bg` fill, 3px bottom `border`, `position: sticky; top: 0`, `z-sticky`.
- The current section's link gets `aria-current="page"` (drawn as an inset 3px underline).
- Four nav items at most. The skip link is the first focusable element on the page.


---

## SpecimenViewer

A framed stage that cycles through live UI components from real projects (forms, tables, cards), showing craft at the component level.

## Markup
```html
<div class="rc-specimen" data-rc-specimen>
  <div class="rc-specimen__head"><span data-rc-specimen-label>Intake form</span><span data-rc-specimen-count>01/03</span></div>
  <div class="rc-specimen__stage">
    <div class="rc-specimen__item" data-name="Intake form"><div style="width:100%;max-width:300px"><div class="rc-field"><span class="rc-label">Company</span><span class="rc-input">Northwind Outfitters</span></div><span class="rc-btn rc-btn--primary rc-btn--block" style="margin-top:16px">Send brief <span>→</span></span></div></div>
    <div class="rc-specimen__item" data-name="Audit table"><div class="rc-table-wrap" style="width:100%;max-width:320px"><table class="rc-table"><thead><tr><th>Page</th><th>LCP</th><th>Status</th></tr></thead><tbody><tr><td>/pricing</td><td>1.1s</td><td><span class="rc-tag rc-tag--ok">Pass</span></td></tr><tr><td>/blog</td><td>2.8s</td><td><span class="rc-tag rc-tag--warn">Fix</span></td></tr></tbody></table></div></div>
    <div class="rc-specimen__item" data-name="Checkout summary"><ul class="rc-ledger body-s" role="list" style="width:100%;max-width:300px"><li><span>Wool throw × 1</span><span class="v">$89.00</span></li><li><span>Total</span><span class="v">$89.00</span></li></ul></div>
  </div>
  <div class="rc-specimen__foot"><span class="rc-cluster" style="--cluster-gap:6px" data-rc-specimen-dots></span><span class="muted" style="margin-left:auto">Components from real builds</span></div>
</div>
```

## Behaviour
`data-rc-specimen`: dots are generated into `[data-rc-specimen-dots]`, each with an accessible "Show …" label. The label and count update on every change. Auto-advances every `dur-specimen` (3.4s) with a 550ms slide, pauses on hover and focus, and doesn't auto-advance under reduced motion. The active dot fills over the interval, so the timing is visible.

## Rules
- Three to six specimens. Rebuild them in HTML with Monolith tokens where possible, or use 2× crops on `surface`.
- Specimens are illustrations: make them inert (`tabindex="-1"`, no real form submission).
- Pair it with WorkTiles. It shows the details, the tiles show whole pages.


---

## StatStrip

Three bordered cells of honest numbers about how the studio works. These are structural facts, not performance claims.

## Markup
```html
<div class="rc-stats"><div><b>1</b><span>Point of contact</span></div><div><b>0</b><span>Hand-offs</span></div><div><b>+</b><span>Bench on call</span></div></div>
```

## Rules
Exactly three cells. Values are facts that can't go stale ("1", "0", "+"), never percentages or client results. Captions are `label-s`, at most four words.


---

## SunStop

A full stop replaced by a small sun sinking below its own baseline. It's the one ambient animation in the system, and the nod to the reference paintings.

## Markup
```html
<h1 class="display-xxl">Precision<br>software<span class="rc-sun" aria-hidden="true"></span><span class="rc-sr">.</span></h1>
```

## Rules
- Only two places on the whole site: the home hero H1 and the footer sign-off.
- Always pair it with a visually hidden "." so screen readers and copy-paste get the punctuation.
- Sized in `em`, so it scales with the heading. The disc is a radial gradient from `dawn` through `gold` to `ember`, clipped by a 0.045em horizon line in `currentColor`.
- Sinks 0.07em over `dur-ambient` (alternate, infinite). Static under reduced motion.
- A viewport that shows the sun-stop gets no other afterglow moment.


---

## Table

A bordered data table with a sunk mono header row and hairline rows. Scrolls sideways inside its own wrapper on narrow screens.

## Markup
```html
<div class="rc-table-wrap"><table class="rc-table"><caption class="rc-sr">…</caption><thead><tr><th scope="col">Page</th>…</tr></thead><tbody>…</tbody></table></div>
```

## Rules
Always include a caption (visually hidden if a heading already names the table). Numbers use `tabular-nums`. Status cells use `rc-tag--ok` / `--warn` (glyph plus word).


---

## Tag

Small mono labels: tags (`rc-tag`), boxed eyebrows (`rc-eyebrow`) and the live status (`rc-status`).

## Markup
```html
<span class="rc-tag">Name withheld</span>
<span class="rc-tag rc-tag--accent">Fast lane</span>
<span class="rc-eyebrow">Developer-led studio · South Shore, Nova Scotia</span>
<span class="rc-status">Booking · Q4</span>
```

## Variants
- `rc-tag`: 2px border, `label-s`. Categories and states ("Retail", "Name withheld").
- `rc-tag--fill`: `fill-strong` inverse. For a tag that must stand out on a busy tile.
- `rc-tag--accent`: `accent` fill with `on-accent` text. Reserved for "Fast lane" and "Most asked for".
- `rc-tag--ok` / `--warn`: status with a ✓ or ! glyph.
- `rc-eyebrow`: boxed `label`, one per hero or page head. It names a place or category.
- `rc-status`: pulsing `status-ok` dot and label. It reads from site settings, so never hard-code availability.

## Rules
Four words maximum in a tag. Never make tags clickable (use Chips in forms, links elsewhere).


---

## TextField

Label, control, helper text and error message, stacked. Covers text inputs, selects and textareas.

## Markup
```html
<div class="rc-field">
  <label class="rc-label" for="q-email">Work email</label>
  <input class="rc-input" id="q-email" name="email" type="email" autocomplete="email" required
         aria-describedby="q-email-err" data-rc-error="Enter an email like name@company.com.">
  <span class="rc-error-msg" id="q-email-err"></span>
</div>
```

## States
Rest: 3px `border`, `surface` fill, `control-md` tall, 16px text (so iOS doesn't zoom). Focus: `focus-ring` outline and `shadow-sm`. Invalid (`aria-invalid="true"`): `status-error` border and 4px error shadow, message with ✕. Optional fields say "(optional)" in the label. Required fields are the default, so they get no asterisk.

## Rules
- Labels are always visible, in mono `label` style. Placeholders are examples ("Current site, staging, Figma…"), never labels.
- Helper text goes before the error in `aria-describedby`. The error element is listed last (`monolith.js` writes to the last id).
- Selects use `rc-select` (custom chevron, same box). Textareas are at least 140px and resize vertically.


---

## Ticker

An ink band of service names scrolling sideways, separated by the clover mark. It sits directly under the home hero.

## Markup
```html
<div class="rc-ticker" aria-hidden="true"><div class="rc-ticker__track"> <!-- items ×2 for a seamless loop --> <span>Marketing sites</span><svg class="rc-mark">…</svg> … </div></div>
```

## Rules
- Duplicate the item list once. The track animates to −50% over `dur-marquee` (32s), linear, infinite.
- Pauses on hover and on focus-within. Under reduced motion it stops and wraps into a static row.
- `aria-hidden="true"`: it's decoration, and every item exists as a real link elsewhere.
- Items are service nouns only. No claims or slogans.


---

## Toast

A short confirmation that rises into the bottom-right corner: ink block, plum hard shadow, `leaf-bright` ✓.

## Usage
```html
Monolith.toast('Brief sent');
```

## Rules
Confirmations only ("Brief sent", "Copied"), three words or fewer, never errors (errors stay next to their field). It's announced through a polite live region and disappears after 4.2s. One at a time.


---

## Wordmark

The logo lockup: the clover mark beside "RED CLOVER" in the `wordmark` style, used in the header, menu sheet and footer.

The mark shown here is a **placeholder** drawn for the reference screens. Swap in the official clover SVG before launch, keeping the `--leaf-c`, `--bloom-c` and `--bloom-hi` custom properties if the new file is built from paths.

## Markup
```html
<a href="/" class="rc-brand" aria-label="Red Clover Software, home"><svg class="rc-mark" aria-hidden="true"><use href="#rc-mark"/></svg><span class="wordmark">Red Clover</span></a>
```

## Rules
- Mark at 24px in the header, 16px in the ticker, never below 20px as a standalone logo.
- Leaves switch from `leaf` to `leaf-bright` automatically inside `data-theme="ink"` and `data-theme="plum"`.
- Clear space equal to the blossom's height on every side. No outlines, rotation or placement on the afterglow.
- The link carries the accessible name "Red Clover Software, home". The SVG is `aria-hidden`.


---

## WorkTile

A screenshot of real work in a bordered, hard-shadowed frame, with a caption row: title on the left, sector or "Name withheld" on the right.

## Markup
```html
<a href="/work/storefront-rebuild" class="rc-tile">
  <div class="rc-tile__shot"><picture>…<img src="…" width="1600" height="1000" alt="Storefront home page, product grid"></picture></div>
  <div class="rc-tile__meta"><span class="heading-m">Storefront rebuild</span><span class="label">Retail · Shopify</span></div>
</a>
```

## Rules
- 16:10, cropped from the top of the page, no device frames. `object-fit: cover; object-position: top`.
- NDA work: flat ink bars over logos in the image itself, plus `<span class="rc-tag">Name withheld</span>` in the meta row.
- Hover lifts the frame only. The caption stays put.
- Alt text describes what the screenshot shows, not the client.
