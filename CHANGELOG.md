# Changelog

## 0.1.0 — first public release

An open-source playground for hero sections, built to work with your coding agent.

### Explore
- Four views: **Canvas** (every template as an artboard at three widths), **Live**,
  **Breakpoints** (real iframes at 1440, 834 and 390 px) and **Recipe** (one look taken apart
  into 9 numbered steps).
- 3 templates (Full Bleed, Problem, Fine Grain), 2 layouts (Split, Centered), 11 motion
  scenes, 6 palettes, 6 type pairs, 8 copy variants and 4 warp feels.

### Tune
- The Design Panel drives every value: palette, shapes, grain and tile grid, point sizes,
  motion and speed, clearance around the copy, the hover warp, copy, type pair and button.
- **Shuffle** builds a new look; for 6 seconds after Shuffle or Reset, **Undo** puts back the
  previous one.

### Share
- **Share** copies a `?look=` link that opens the exact look before the first frame.
- **Copy** puts the look on the clipboard as JSON.

### Ship
- `src/components/DitherBackground/`: the dither field as one React component (colour layers,
  scene motion, pixel grid, dot renderer, hover reveal), with a `shader` prop.
- `lookToBackgroundProps(json)` turns a copied look into component props and lists what does
  not carry over.

### Work with your coding agent
- `AGENTS.md`, `DESIGN.md`, `GLOSSARY.md` and design-system contracts with source hashes.
- `npm run check`: typecheck, build, token lint, contracts and a headless-Chrome smoke run.
- Page probes `window.__heroA11y()` (APCA contrast) and `window.__heroAlign()` (layout locks).
- How-to guides in `docs/guides/`: add a control, the Design Panel, add a shader or hero, use
  a look in your project.

### Quality
- Accessibility: keyboard focus moves into and out of the Design Panel, the phone overlay
  keeps focus inside and closes on Escape, results are announced to screen readers, reduced
  motion holds the hero still, lab text meets APCA Lc 60 / 75.
- Mobile: the panel starts closed on phones, 44px close target, touch drives the hover warp,
  no horizontal scroll at 375 px.
- Stability: an error boundary with a reload, guarded URL params, a perf strip that reports
  FPS, worst frame, blocked time, GPU time, INP, CLS and live WebGL contexts.
