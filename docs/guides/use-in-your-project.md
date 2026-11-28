# Use a Hero Lab look in your project

This guide takes a look you tuned in the lab into your own React project. You can do it by
hand or give the steps to a coding agent.

```
 tune in the lab  →  save the look      →  ship the background      →  rebuild the text side
 Design Panel        Copy (JSON)           DitherBackground.tsx        hero-copy-block.md
 Shuffle / Undo      Share (?look= link)   + fromLook.ts               hero-split / hero-centered
```

Only the dither field ships as a component. The copy block, layout and button stay in the
lab. Section 4 says how to rebuild them in your own stack.

## 1. Tune

1. Run `npm install`, then `npm run dev`, and open `http://localhost:5173/hero-lab/`.
2. Pick a view with the pill at the bottom of the window:
   - **Canvas**: every template as an artboard at three widths. Click one to make it live.
   - **Live**: the hero at your window size, with the Design Panel beside it.
   - **Breakpoints**: real iframes at 1440, 834 and 390 px.
   - **Recipe**: one look built up step by step, from a bare scene to the full template.
3. Open the Design Panel with <kbd>⌘</kbd>/<kbd>Ctrl</kbd> + <kbd>Shift</kbd> + <kbd>E</kbd>.
4. Change palette, shapes, grain, grid, motion, hover warp, copy, type pair and button.
5. Press **Shuffle** for a new look. For 6 seconds after Shuffle or Reset, the Reset button
   reads **Undo** and puts back the look from before.

## 2. Save the look

The panel header has two ways to save a look. Both live in `src/heroes/dither/DitherPanel.tsx`.

**Copy** writes the look as JSON to the clipboard. The shape comes from `lookJson()` in
`src/heroes/dither/shareLook.ts`: a version field plus the 14 keys in `LOOK_KEYS`.

```json
{
  "_ditherConfig": 3,
  "activeTemplate": "full-bleed",
  "initialState": "problem",
  "activeScene": null,
  "palette": "signal",
  "typePair": null,
  "composition": { "mode": "split" },
  "copyVariant": "full-bleed",
  "shader": { "colorBack": "#0A1714", "alphaLayers": [ ... ], "type": "8x8", ... },
  "edge": { ... },
  "hover": { ... },
  "pixelGrid": { ... },
  "animation": { ... },
  "layout": { ... },
  "button": { ... }
}
```

**Share** copies the current URL. The lab keeps the address bar on the current look: it writes
`?look=<base64url of the Copy JSON>&view=<view>` 400 ms after each change (not in Recipe). A
share link applies the look before the first frame.

`_ditherConfig` is `LOOK_VERSION` (now `3`). The lab bumps it when the look changes shape.
An old link with another version does not decode: the lab logs a console warning, ignores the
look and opens on the first template. A link with a valid version but an unknown palette,
scene or copy id keeps the rest and fills that field with the default.

Other URL parameters (read in `src/heroes/dither/urlParams.ts` and `src/lab/HeroLab.tsx`):

| Param | Value | Does |
|---|---|---|
| `look` | base64url JSON | The whole look. Share writes it. |
| `view` | `templates`, `live`, `breakpoints`, `layers` | Opens a view. `templates` is Canvas, `layers` is Recipe. |
| `scene` | a scene id, for example `orbit`, `radar-scan` | Applies a motion scene on top of the look. |
| `state` | `problem` or `fix` | Which colour state rests on top. |
| `copy` | a copy variant id | Swaps the copy text. |
| `guides`, `baselines`, `boxes` | `1` | Turns on an alignment overlay. |
| `preview` | `1` | Bare hero with no lab chrome (the breakpoint iframes use it). |

`scene`, `copy` and `state` win over the look. About 400 ms after load, the lab removes them
from the address bar and writes a new `look` that holds them.

## 3. Ship the background

`src/components/DitherBackground/DitherBackground.tsx` is the dither field as one React
component. `fromLook.ts` turns a Copy JSON into its props. Neither file imports the lab.

1. Copy both files into your app, for example into `src/components/`.
2. Install the one runtime dependency:

   ```bash
   npm install @paper-design/shaders-react
   ```

3. Save the Copy JSON as `src/my-look.json`.
4. Render the background inside a positioned parent:

   ```tsx
   import { DitherBackground } from './components/DitherBackground'
   import { lookToBackgroundProps } from './components/fromLook'
   import look from './my-look.json'

   const { props, dropped } = lookToBackgroundProps(look)
   if (import.meta.env.DEV && dropped.length) console.info('Not carried over:', dropped)

   export function Hero() {
     return (
       <section style={{ position: 'relative', minHeight: '100svh', isolation: 'isolate' }}>
         <DitherBackground {...props} style={{ zIndex: -1 }} />
         <h1>Your headline</h1>
       </section>
     )
   }
   ```

The component needs React 19 (it takes `ref` as a normal prop). It loads no fonts and no
CSS. It fills its parent, so the parent needs `position: relative` (or another non-static
position) and a height. Your text is a sibling and keeps your fonts.

`lookToBackgroundProps(json)` returns `{ props, dropped }`. It checks every field. A wrong
type or an unknown id is skipped, and the component default fills it. It throws if the input
is not an object or `_ditherConfig` is not `3`.

**Carries over:** colour layers (colour, opacity, shape), background colour, texture (type,
size, scale, rotation, layer spread), motion, pixel grid, renderer (`color` or `points`),
pause, and the hover reveal (layers, radius, on or off). The lab's Speed is folded into the
motion rates. A lab scene id carries over only if the component has it (`gentle-drift`,
`orbit`, `living-texture`, `radar-scan`, `still`) and Speed is 1. Otherwise the values go in.

**Does not carry over** (listed in `dropped` when present): copy text, type pair, palette
name, composition, layout, button, edge and clearance, the warp feel (`warpRotate`,
`warpRound`, `warpScale`, `warpJitter`, `warpErrorText`), the roaming warp (`hover.mode`
`roam` or `both`), grid with snap off, and point-size contrast.

To change the texture without a look, pass `shader`. Any subset works, and the rest keep
`defaultShader`:

```tsx
<DitherBackground scene="orbit" shader={{ type: '4x4', size: 8 }} />
```

### Next.js App Router

`DitherBackground.tsx` uses `useState`, `useEffect`, `window` and `matchMedia`, so it starts
with a `'use client'` line. Keep that line when you copy it. Call `lookToBackgroundProps` in a
client component too, so the props are built in the browser:

```tsx
// app/hero.tsx
'use client'
import { DitherBackground } from '@/components/DitherBackground'
import { lookToBackgroundProps } from '@/components/fromLook'
import look from './my-look.json'

const { props } = lookToBackgroundProps(look)

export function Hero() {
  return (
    <section style={{ position: 'relative', minHeight: '100svh', isolation: 'isolate' }}>
      <DitherBackground {...props} style={{ zIndex: -1 }} />
    </section>
  )
}
```

### Behaviour you get for free

- **Reduced motion.** With `prefers-reduced-motion: reduce`, the field shows one still frame.
  The hover reveal still works.
- **Off screen.** An `IntersectionObserver` stops all motion while the field is out of view.
- **No React renders per frame.** One `requestAnimationFrame` loop at 24 fps writes to refs.
- **WebGL budget.** Browsers allow about 16 WebGL contexts per page. With the grid off, each
  colour layer is one context. The reveal's contexts mount on the first hover and unmount
  2 s after the pointer leaves. If you put several heroes on one page, keep the grid on or
  use fewer layers.

## 4. Rebuild the text side

The copy block, the layout and the button are not in the component. The lab keeps them in
`src/heroes/dither/DitherHero.tsx`, which depends on the lab store. Do not copy that file.
Use the contracts as a spec and rebuild the text side in your own stack:

- [`design-system/patterns/hero-copy-block.md`](../../design-system/patterns/hero-copy-block.md):
  one headline, an optional sub, an optional response line and one CTA; type scale; APCA
  colour rules.
- [`design-system/layouts/hero-split.md`](../../design-system/layouts/hero-split.md): copy at
  the bottom on a 12-column grid; the right column locks to the left one by baseline.
- [`design-system/layouts/hero-centered.md`](../../design-system/layouts/hero-centered.md):
  one centred column with clearance round the text.

The look's `composition.mode` (`split` or `centered`) tells you which layout contract to use.

## 5. Work with a coding agent

Give the agent the Copy JSON, not the share link. The JSON is readable, and `fromLook.ts`
reads it directly. A share link is base64url; an agent must decode it first, and it carries
the same data.

Prompt to ship the background:

> Copy `src/components/DitherBackground/DitherBackground.tsx` and `fromLook.ts` from Hero Lab
> into `src/components/`. Run `npm install @paper-design/shaders-react`. Save this look as
> `src/my-look.json` and render `<DitherBackground {...lookToBackgroundProps(look).props} />`
> behind my hero, inside a `position: relative` parent. Keep my fonts and my copy. Log the
> `dropped` list. Then run the typecheck and the build. Look: `<paste the Copy JSON>`

Prompt to rebuild the text side:

> Read `design-system/patterns/hero-copy-block.md` and `design-system/layouts/hero-split.md`
> from Hero Lab. Rebuild that copy block in my stack with my fonts and tokens. Keep one CTA and
> the baseline lock between the two columns. Check text contrast against the look's
> `shader.colorBack`.

For Next.js, add: *"This is the App Router. Keep the `'use client'` line in DitherBackground.tsx and render it from a client component."*

### Read a look from a running lab

If the agent can drive a browser on the lab (for example `http://localhost:5173/hero-lab/`),
it can read these probes in the page:

| Probe | Returns |
|---|---|
| `window.__dither()` | The full live store state. The 14 `LOOK_KEYS` in it are the look. |
| `new URL(location.href).searchParams.get('look')` | The share link look, base64url. |
| `window.__heroA11y()` | One APCA contrast check per copy line (headline, sub, response, CTA). |
| `window.__heroAlign()` | The Split layout's lock errors in px (`0` is aligned); `null` in Centered. |

`window.__dither()` holds more keys than a look. To get the exact Copy JSON, press Copy, or
keep only `_ditherConfig: 3` and the 14 keys.

### Verify

1. Run the typecheck and the build in your project.
2. Take a screenshot of the hero next to the same look in the lab (`?look=...&view=live`).
3. Turn on reduced motion (DevTools > Rendering > Emulate `prefers-reduced-motion`) and check
   for a still frame.
4. Scroll the hero out of view and check that the CPU drops.
5. Check that `dropped` holds only what you expect.

## 6. Try a look before you ship it

The demo page renders `DitherBackground` alone, with your page font and no lab CSS.

1. Run `npm run dev` in Hero Lab.
2. Open `http://localhost:5173/hero-lab/dither-background.html`.
3. Paste the Copy JSON into the "Hero Lab look" box. The status line lists what is not shown.
4. Clear the box to go back to the demo switches.

The paste box is dev only. The public demo at
[hero-lab.netlify.app/dither-background.html](https://hero-lab.netlify.app/dither-background.html)
has the switches but not the box.
