# Homepage hero artwork

The Home hero in `apps/site/src/pages/index.astro` retains the page's real H1, lede, CTA and secondary links. Their copy and destinations still come from Payload Pages → Home. Header and ticker use the existing supplied SVG logo assets, and both site fonts stay self-hosted. The painted type and clover lawn were adapted from the supplied `red-clover-hero-clover-lawn` HTML/CSS/JS prototype; its placeholder brand marks and Google Fonts were deliberately omitted.

`apps/site/src/hero/cloverHero.ts` measures the heading, sun and CTA column, then clips the dusk scene to the selectable H1 text. The lawn is a single decorative SVG with two rows of clovers. Both the sun and lawn stay still with either motion preference. Resizing, font loading and live edits redraw the scene to fit the content.

The HTML first paints a plain ink heading on paper. The script only enables clipped paint after an SVG exists and the browser supports text clipping. If JavaScript is disabled, fails, or loads slowly, the content, links and real brand artwork remain available with the solid heading; the lawn simply stays absent. The script paints arbitrary CMS headlines, and replots when Live Preview edits replace the default two-line `Precision / software` markup. Plants are height-capped below the current text and CTA column so longer editor copy keeps its own space. No new dependency, external font, stock image, or CMS field is needed for artwork parameters.

The Home heading keeps its stepped dusk bands and ink shadow. Its fill uses the existing palette mixed with ink. The lightest band is `#85632F`, which measures 4.62:1 against paper `#F0EBE1`. Forced colours and print use solid system text. Review the rendered letter edges again if the paper or illustration palette changes.

Before launching, inspect the site yourself at 320px and 390px portrait, 1024px and desktop, with 200% zoom, reduced motion and JavaScript disabled. Preview a longer CMS heading and lede plus changed hero links in Payload. Confirm the real logo is present in header/ticker and the lawn stays beneath the text at each width. The project build and visual checks are performed on your workstation.
