# Hero Lab

**An open-source playground for hero sections, built to work with your coding agent.**

Explore a shader hero, see how it is built step by step, tune every value, share the exact
look as a link, and copy the component into your own project.

### [→ Open the live lab](https://hero-lab.netlify.app)

![Hero Lab — the Canvas view: every hero template as an artboard, at desktop, tablet and phone widths](docs/preview.jpg)

The background is a real WebGL dithering shader, not a video or an image. Every dot, colour
and motion value is a control. A question like "what does this hero look like at 390px, in
motion, with a warmer palette?" usually costs a build, a deploy and a screenshot. Here it
costs a drag.

---

## Try it

```bash
npm install
npm run dev      # → http://localhost:5173/hero-lab/
```

Press <kbd>⌘</kbd>/<kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>E</kbd>, or click **Design
controls**, to open the Design Panel. The look lives in the address bar (`?look=`), so a
reload keeps it. **Reset** in the panel brings a template back to how it was authored.

## The loop

```
 explore             tune              share              ship
 Canvas · Recipe  →  Design Panel  →   ?look= link   →    copy DitherBackground
                          ↑                                     │
                          └──── your agent edits, npm run check ┘
```

### 1. Explore

Switch views with the pill at the bottom of the window:

| View | What it is for |
|------|----------------|
| **Canvas** | Every template as an artboard at three widths. The lab opens here. Click an artboard to make it live |
| **Live** | The hero at your window size, with the Design Panel beside it |
| **Breakpoints** | Desktop 1440, tablet 834 and phone 390, each a real iframe at native width, so media queries and the shader behave as they do on a device |
| **Recipe** | One look taken apart into numbered steps, so you see what each step adds |

**Recipe** starts from a bare scene, one grey shape on the back colour, and adds one step at
a time:

1. Shape · 2. Grain · 3. Tile grid · 4. Palette · 5. Motion · 6. Point sizes ·
7. Clearance · 8. Layout · 9. Hover warp

Each step names the Design Panel group it maps to and offers that group's picks in place.
Steps 1–7 are the core of any look. Layout and Hover warp are the signature of a template.

### 2. Tune

The Design Panel drives the live scene: palette, shapes, grain and tile grid, point sizes,
motion and speed, clearance around the copy, the hover warp, the copy itself, the type pair,
the button and the alignment guides.

**In the box:** 3 templates (Full Bleed, Problem, Fine Grain), 2 layouts (Split, Centered),
11 motion scenes, 6 palettes, 6 type pairs, 8 copy variants and 4 warp feels.
**Shuffle** rolls a new combination that still holds together.

![The Design Panel open beside the live hero](docs/panel.jpg)

### 3. Share

**Share** copies a link that opens on the exact look, applied before the first frame, so
there is no flash of the default. **Copy** puts the look on the clipboard as JSON, to pin it
as a preset in this repo, or to turn into `DitherBackground` props with
`lookToBackgroundProps` from
[`src/components/DitherBackground/fromLook.ts`](src/components/DitherBackground/fromLook.ts).

Other URL parameters:

| Param | Does |
|-------|------|
| `look` | The whole look, encoded (what Share writes) |
| `view` | `templates` (Canvas), `live`, `breakpoints`, `layers` (Recipe) |
| `scene` | A motion scene: `orbit`, `radar-scan`, `error-sweep`, … |
| `state` | `problem` or `fix`: which state rests on top |
| `guides`, `baselines`, `boxes` | `1` turns on an alignment overlay |

### 4. Ship

[`src/components/DitherBackground`](src/components/DitherBackground/README.md) is the hero's
dither field as one React component. It has the colour layers, scene motion, pixel grid,
dot renderer and hover reveal, and no lab store and no fonts. It respects reduced motion and
pauses off screen.

1. Copy `DitherBackground.tsx` into your app.
2. Run `npm install @paper-design/shaders-react`.
3. Render `<DitherBackground scene="orbit" />` behind your hero.

See it alone at [hero-lab.netlify.app/dither-background.html](https://hero-lab.netlify.app/dither-background.html), or at `/hero-lab/dither-background.html` on the dev server.

## Work with your coding agent

The repo gives an agent the same rules a person would follow, and checks that prove a change
is correct:

- [`AGENTS.md`](AGENTS.md): what to read before a change, and what must pass after it.
- [`DESIGN.md`](DESIGN.md) and [`design-system/`](design-system/): contracts for the lab
  parts, the two hero layouts and the hero copy block. Each contract stores a hash of its
  source files, so a code change without a contract review fails the check.
- [`GLOSSARY.md`](GLOSSARY.md): one word for each idea (Look, Recipe, Clearance, Warp…), so
  you and the agent mean the same thing.
- `npm run check`: typecheck, build, token lint, contracts and a headless-Chrome smoke run
  (every view, every template's Recipe, share-link round trip, APCA contrast for every copy
  variant). `npm run check:fast` skips the browser.
- Page probes: `window.__heroA11y()` returns the APCA contrast of each copy line.
  `window.__heroAlign()` returns the Split layout's alignment error in px.
- An edit-time hook in [`.claude/settings.json`](.claude/settings.json) flags a raw colour
  or size the moment an agent writes it.

Step-by-step guides for you or your agent: [add a control, change the Design Panel, add a
hero or shader, use the component in your project](docs/guides/README.md).

A typical prompt: *"Make Fine Grain's palette warmer, keep APCA above 75 on the headline,
and run `npm run check`."*

## Build your own panel

The Design Panel is made from plain React parts in [`src/lab/ui/`](src/lab/ui/), with no
store imports: `SliderRow`, `Segmented`, `Toggle`, `SectionLabel`, and `LivePreview`, a
canvas tile that draws a live preview on one shared 30 fps loop. Fork them to build a
panel for your own hero, with controls named in your own words.

## Built on Paper Design's shaders

The dithering shader is
**[@paper-design/shaders](https://github.com/paper-design/shaders)** by
**[Paper Design](https://paper.design)**: free, open source, MIT.

To be precise about the split: Paper Design wrote the shader. Hero Lab adds the controls,
the tile-field renderer and pixel-grid masking, the hover warp, the Recipe, the artboard and
breakpoint views, share links and the agent harness. If you only want the shader, take it
from Paper directly. Their [shader playground](https://shaders.paper.design) is the better
place to explore the rest of their library.

## Under the hood

Vite 7, React 19, TypeScript, Tailwind v4 and Paper Design's shaders. Four runtime
dependencies, on purpose. The hover tile field is a hand-written WebGL2 renderer; see
[ADR 0001](docs/adr/).

How it is put together (views, adding a new hero, deploy): **[docs/architecture.md](docs/architecture.md)**.

```bash
npm run typecheck
npm run build    # production build → dist/
npm run preview  # serve that build
npm run check    # every gate, as CI runs it
```

Fonts load from Google Fonts and Fontshare at runtime.

## License

[MIT](LICENSE) — © 2026 Gleb Stroganov.

`@paper-design/shaders` is separately MIT licensed, © 2024 Lost Coast Labs, Inc.
(Paper Design).

---

**Gleb Stroganov** — design engineer at [Evil Martians](https://evilmartians.com), building
developer tools and AI agent interfaces. Lisbon.

[**glebstroganov.com**](https://glebstroganov.com) · [GitHub](https://github.com/strongeron) · [X](https://x.com/strongeron)

More in the same vein: [Sound Playground](https://glebstroganov.com/sound-playground/), a
modular synth in the browser.
