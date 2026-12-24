# ChaosCanvas-2

**Deterministic client-side UI/UX stress, polish & accessibility testing studio.**
Zero backend · zero API keys · screenshots never leave your browser.

Live: https://chaoscanvas-2.vercel.app/

Built by S Krithika (B.E. CSE, RVCE Bengaluru).

---

## What it does

Drop, paste or upload a UI screenshot — or press **Demo audit** — and inspect it with exact pixel math instead of guesses.

| Area | Features |
|---|---|
| **Inspect** | Pixel eyedropper → WCAG 2.1 contrast ratio with AA/AAA badges and the nearest passing HEX · 4–8× loupe with live HEX · dominant 6-colour palette · N×N contrast matrix · 60-30-10 balance score |
| **Vision** | Protanopia, deuteranopia, tritanopia, achromatopsia (SVG `feColorMatrix`), low-vision blur, sunlight glare · adjustable squint test · grayscale value-check |
| **Layout** | 4px / 8px / 12-column grids · thumb-zone reach overlay · rule of thirds · golden-ratio spiral · Sobel edge-density clutter heatmap · desktop / tablet / mobile frames with orientation flip |
| **Diff** | Before/After wipe slider · neon-magenta pixel-diff with adjustable threshold and % changed |
| **Pins** | Numbered bug pins tagged by persona (Visual, Motor, Cognitive, Keyboard-only) and severity, saved in `localStorage` |
| **Code** | HTML snippet auditor: missing `alt`, unlabeled inputs, icon-only buttons without names, `button` without `type`, clickable `div`s, positive `tabindex`, missing/zoom-blocking viewport meta, missing `lang` |
| **Export** | CSS `:root` tokens and Tailwind config from the palette (with WCAG-fixed text shades) · Markdown audit report (copy or download `.md`) · Print / PDF of the report · shareable snapshot link (state encoded in the URL hash) |

The site has two views, switched from the tabs in the top bar:

- **Overview** (`/` or `/#home`) — the scroll-driven landing page.
- **Studio** (`/#studio`) — the full testing studio on its own page. Every "Open studio", "Show more" and "Demo audit" button opens it, the browser Back button returns to Overview, and `#studio` links open the studio directly. Shared snapshot links (`#audit-…`) open in the studio too.

Press **Ctrl/⌘ + K** anywhere for the command palette (it also has "Go to Studio" / "Go to Overview").

## Visual effects

- **Magic Rings** — glowing rings behind the hero (pulse outward, swell toward the cursor, flare on click) and rippling out from the lens in the ending scene. WebGL2.
- **Metallic Paint** — liquid chrome flowing over the ChaosCanvas logo in the top bar; tilts with the cursor. WebGL2.
- **Split Text** — the CHAOSCANVAS title rises in letter by letter on load; section titles do the same when they scroll into view.

All three are vanilla-JS ports of [React Bits](https://reactbits.dev) components (see `THIRD_PARTY_NOTICES.md`). Without WebGL2 the plain logo and the static rings show instead; with *reduced motion* turned on, titles appear without animating.

## Project structure

```
index.html      markup: Overview view (scroll-driven landing) + Studio view
css/style.css   all styles (landing scenes, studio, command palette, print)
js/app.js       all logic (colour math, analysis, rendering, landing scroll scenes)
favicon.svg
THIRD_PARTY_NOTICES.md  React Bits licence for the ported effects
vercel.json     static hosting config + security headers
```

No build step and no dependencies. The only external request is Google Fonts (Inter Tight, Inter, JetBrains Mono, Courier Prime).

## Run locally

Any static server works:

```bash
npx serve .
# or
python3 -m http.server 8080
```

Then open http://localhost:8080 (or the port shown). Opening `index.html` directly from disk also works.

## Deploy to Vercel

1. Push this folder to `github.com/Krithika-Selvam13/ChaosCanvas-2`.
2. In Vercel, import the repo. Framework preset: **Other**. Build command: none. Output directory: `.` (root).
3. Every push to `main` redeploys in a few seconds.

## How the core maths works

- **Contrast** — relative luminance `L = 0.2126 R + 0.7152 G + 0.0722 B` on linearised sRGB, ratio `(L1 + 0.05) / (L2 + 0.05)`. Thresholds: AA 4.5 (3 large), AAA 7 (4.5 large). The suggested fix mixes the text colour toward black or white in 1% steps until it passes.
- **Palette** — pixels sampled (~80k), bucketed to 4 bits per channel, merged within RGB distance 56, top 6 kept.
- **Clutter** — Sobel gradient magnitude summed over 16×16 px blocks and normalised; blocks above 0.45 count as dense.
- **Diff** — a pixel is "changed" when any channel differs by more than the threshold (default 32/255).

## Notes

- Pins and the last code snippet are stored in `localStorage` on the viewer's device only.
- Snapshot links carry pins, contrast checks and filter state, not the screenshot itself.
- The landing page respects `prefers-reduced-motion` for CSS transitions; scroll scenes stay scroll-linked.
