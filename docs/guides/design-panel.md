# The Design Panel, and how to build your own

This guide explains how the Design Panel is mounted and built, and how to build a
panel for another hero or project. Read [DESIGN.md](../../DESIGN.md) and
[GLOSSARY.md](../../GLOSSARY.md) first. Related guides:
[add-a-control.md](add-a-control.md) (one new setting in this panel),
[add-a-hero-or-shader.md](add-a-hero-or-shader.md) (a new hero) and
[use-in-your-project.md](use-in-your-project.md) (the parts outside Hero Lab).

## Component tree

```
HeroLab (src/lab/HeroLab.tsx)          owns panelOpen, showPanel, Cmd/Ctrl+Shift+E
├── <main inert={behindPanel}>         the current view, margin-right = panelOffset
│   └── Canvas / Breakpoints toolbar → DesignToggle (variant "toolbar")
├── DesignToggle variant="edge"        Live view only, while the panel is closed
└── <Suspense> DesignPanel (lazy)      src/lab/DesignPanel.tsx, <aside data-design-panel>
    ├── header (h-lab-bar, outside the scroll)
    │   ├── <h2 class="sr-only">Design Panel</h2>
    │   ├── DitherPanelActions         Shuffle · Copy · Share · Reset/Undo + role="status"
    │   └── close button (closeRef)
    └── scroll body (overflow-y-auto, overscroll-contain)
        └── DitherPanel                src/heroes/dither/DitherPanel.tsx
            └── Group × N              SectionLabel + Segmented / SliderRow / Toggle /
                                       pick tiles with LivePreview / ShapePicker
```

## 1. Mounting: HeroLab and DesignPanel

`HeroLab` owns the open state. The panel never decides when it shows.

- `panelOpen` starts from `localStorage` key `PANEL_OPEN_KEY` (`'design-panel:open'`).
  On a first visit it is open from `sm` up and closed on a phone (`max-width: 639px`).
- `togglePanel(next)` sets `panelToggled.current = true`, then `setPanelOpen(next)`.
  Every user action goes through `togglePanel`, so focus moves only after a person acts.
- `showPanel = panelOpen && viewMode !== 'layers'`. The panel shows in Live,
  Breakpoints and Canvas (`'templates'`). Recipe (`'layers'`) hides it but keeps `panelOpen`.
- `PANEL_WIDTH = 320` matches `sm:w-80` in `DesignPanel`. `panelOffset` is
  `PANEL_WIDTH` from `sm` up and `0` on a phone. Each view gets
  `marginRight: panelOffset`, so the panel pushes the content and does not cover it.
- On a phone the panel is full width and covers the page. `behindPanel = isNarrow && showPanel`
  sets `inert` on `<main>`, so keyboard and screen-reader focus stay in the panel.
- The keyboard handler toggles the panel on Cmd/Ctrl + Shift + E. On a phone,
  Escape closes it (only if no other handler called `preventDefault`).
- `DesignPanel` is `lazy(() => import('./DesignPanel'))`. It is about 90 KB raw and
  the hero paints without it. The `Suspense` fallback is an empty `<aside>` of the
  same size with `aria-busy="true"`, so the column paints at once.

```tsx
const showPanel = panelOpen && viewMode !== 'layers'
const panelOffset = showPanel && !isNarrow ? PANEL_WIDTH : 0
// ...
{showPanel && <Suspense fallback={<aside aria-label="Design Panel" aria-busy="true" … />}>
  <DesignPanel onClose={() => togglePanel(false)} focusOnMount={panelToggled.current} />
</Suspense>}
```

`DesignPanel` is the docked shell: a fixed `<aside aria-label="Design Panel">` at
`z-[1000]`, `bg-lab-panel`. The header holds the hero's actions and the close button.
The header sits outside the scroll, so the actions stay in reach. The body is
`flex-1 overflow-y-auto overscroll-contain` with `max-sm:pb-24`, which clears the
view bar and perf strip on phones.

### How a hero provides its panel (today)

`HeroEntry` in `src/lab/registry.ts` has `id`, `name`, `tagline`, `engine`,
`component` and `applyUrlParams`. It has no panel field. `DesignPanel.tsx` imports
the Dither panel directly:

```tsx
import DitherPanel, { DitherPanelActions } from '../heroes/dither/DitherPanel'
```

There is one hero, so this works. A second hero needs a choice. One option is a
`panel` and `actions` field on `HeroEntry` that `DesignPanel` reads from
`getHero(...)`. This guide does not decide that; see
[add-a-hero-or-shader.md](add-a-hero-or-shader.md).

## 2. Inside DitherPanel

`DitherPanel` reads the store once with `const state = useDitherStore()`. Each
control writes back with a named setter from `ditherStore.ts`. There is no local
copy of the settings. The only local state is `layer`, the layer that Shape edits.

### The store pattern

`ditherStore.ts` is a module-level store read through `useSyncExternalStore`:

```ts
export function useDitherStore() {
  return useSyncExternalStore(subscribe, getSnapshot);
}
export function setHoverConfig(patch: Partial<DitherHoverConfig>) {
  state.hover = { ...state.hover, ...patch };
  emit();
}
```

- A setter merges a patch and calls `emit()`. `emit()` makes a new `state`
  object and calls every listener.
- `batchDitherUpdates(run)` holds the emit until `run` returns. Use it when one
  pick changes several settings (Display, Shuffle), so the hero never draws a half state.
- `snapshotDitherState()` / `restoreDitherState(snap)` copy and put back the whole
  state with `structuredClone`. Undo and Recipe use them.
- `getDitherState` and `subscribeDitherStore` read the store outside React.

### Groups, in order

`Group({ title, value, children })` is a local helper: a `<section>` with a
`SectionLabel level={4}` and an optional `value` on the right (`text-lab-xs
text-lab-fg-subtle tabular-nums`). The groups render in this order:

1. Start from: template pick tiles, `applyHeroTemplate(t.id)`.
2. Layout: Split / Centered tiles, `setComposition(id)`.
3. Clearance: only when `state.composition.mode === 'centered'`. Segmented rows write `setEdgeConfig`.
4. At rest: Problem / Fix, `setInitialState`.
5. Palette: palette tiles, `setPalette(id)`.
6. Grid: a 1:1 `LivePreview` strip, then Grain (`setGrain`), and with a tile grid Gap (`setGap`) and
   Display. Size contrast (`SliderRow`) shows only in point mode.
7. Shape: hidden when `gpuPath` is true (the GPU tile field ignores layer shapes). Uses `ShapePicker`.
8. Speed: `speedStops`, `setAnimationConfig`.
9. Hover · warp: Warp mode, Size (`SliderRow`), Warp feel tiles, `setHoverConfig`.
10. Copy: copy variant tiles, `setCopyVariant`.
11. Type pair: `setTypePair`.
12. Button: Square / Rounded / Pill, `setButtonConfig`.
13. CTA aligns to sub: only when the composition is not Centered.
14. Guides: three inline `Toggle`s, `setLayoutConfig`.

A group that does nothing for the current look is hidden, not disabled.

### Pick tiles and live previews

A pick tile is a native `<button aria-pressed>` with the `card` class
(`${pickTile} p-1.5`; `pickTile` is in `src/lab/ui/pickTile.ts`). Inside it, a
`LivePreview` draws what the pick does, and a `<span>` names it:

```tsx
<button type="button" aria-pressed={state.palette === id} onClick={() => setPalette(id)} className={`${card} grid gap-1 p-1`}>
  <LivePreview className="w-full h-12 rounded-sm" rate={…} draw={(ctx, time, W, H, dpr) => { drawField(ctx, W, H, {…}) }} />
  <span className="truncate text-lab-xs font-medium">{p.label}</span>
</button>
```

- `LivePreview` (`src/lab/ui/LivePreview.tsx`) is a 2D canvas. One shared
  `requestAnimationFrame` loop runs every preview at 30 fps at most (`FRAME_MS`).
  The loop stops when no preview is visible (`IntersectionObserver`) or when
  `prefers-reduced-motion: reduce` is on. `rate={0}` gives a still frame.
- The canvas is `aria-hidden` and `pointer-events-none`. The button carries the name and state.
- `panelSketch.ts` holds the drawing code: `drawField`, `drawHero` (a port of
  Paper's Dithering shape maths), `drawPointField`, `previewWarp`, `drawClearance`,
  `drawCopyBars`. They are sketches, not the shader.
- Preview clocks follow the hero: `tempo` is `a.speed` (0 while paused), and
  `shapeRate` follows `shader.speed` × Speed.

`ShapePicker.tsx` edits one layer at a time. Props: `layers`, `layer`, `onLayer`,
`onShape(layer, shape)`, `scale`, `onScale`, `sketch`, `now`, `rate`, `preview`.
`SHAPES` lists the seven shapes.

### DitherPanelActions

`DitherPanelActions` renders in the panel header, in one `role="group"
aria-label="Panel actions"` track (`actionTrack`, `action`). The buttons are
commands, so they have no `aria-pressed`.

- **Shuffle**: `withUndo('shuffle', shuffle)`. About one press in three picks an
  authored look from `shuffleLooks.ts` (`shuffleLooks: ShuffleLook[]`, a template
  id or a pasted `config`), never the same one twice in a row. Otherwise it builds
  a new look inside `batchDitherUpdates`. To add a look, paste a Copy result as a
  new `config` entry in `shuffleLooks.ts`.
- **Copy**: writes `JSON.stringify(lookJson(state), null, 2)` to the clipboard.
  `lookJson` is in `shareLook.ts`.
- **Share**: copies `window.location.href`. HeroLab keeps `?look=` and `?view=` in
  the address bar, so the URL is the share link.
- **Reset / Undo**: Reset calls `applyHeroTemplate(state.activeTemplate ?? heroTemplates[0].id)`.
  `withUndo` takes a `snapshotDitherState()` first. For 6 s the button reads Undo
  and calls `restoreDitherState(undo.snap)`. Reset uses `text-lab-danger`.
- Labels swap through `StableText`, so the buttons keep their width.

## 3. Contracted parts

Use these parts. Do not rebuild them from class strings. The parts in
`src/lab/ui/` import only from `react`, so they copy to another project as they are.

| Part | Use it for | Contract |
| --- | --- | --- |
| `Segmented` | One of 2 to about 6 short options; applies at once. `label` is required. | [segmented.md](../../design-system/components/segmented.md) |
| `SliderRow` | One bounded number where dragging is the point. | [slider-row.md](../../design-system/components/slider-row.md) |
| `Toggle` | One independent on/off setting. `inline` for a row of toggles. | [toggle.md](../../design-system/components/toggle.md) |
| `SectionLabel` | The heading of a settings group; a real `h2`–`h4`. | [section-label.md](../../design-system/components/section-label.md) |
| `LivePreview` | A small canvas that shows what a pick does. Never a control. | [live-preview.md](../../design-system/components/live-preview.md) |
| `StableText` | A label that flips between known values without a width change. | [stable-text.md](../../design-system/components/stable-text.md) |
| `LabToolbarTitle` | The first item of a lab view toolbar. Not in the panel. | [lab-toolbar-title.md](../../design-system/components/lab-toolbar-title.md) |
| `DesignToggle` | Opens the panel from a toolbar or the Live edge tab. | No contract file. See `src/lab/ui/DesignToggle.tsx` and DESIGN.md (2026-11-22). |

Rules from DESIGN.md that a panel must keep:

1. Use `lab-*` tokens only: `bg-lab-panel`, `text-lab-fg`, `text-lab-fg-muted`,
   `text-lab-fg-subtle`, `border-lab-border`, `lab-focus`. No raw hex, `white/NN`
   or `text-[Npx]`. An exception needs `ds-exception: <why>` on the line or the
   line above (example: the Type pair specimen `text-[22px]`).
2. Keep `text-lab-2xs` (10px) for section labels and badges. Use `text-lab-xs` or larger elsewhere.
3. Keep `lab-accent` for "on" and `lab-danger` for destructive actions.
4. Keep hit areas at 24×24 CSS px or more.
5. Use a native `<select>` for more than about six options.
6. Run `npm run lint:tokens` while you work, and `npm run check` before you finish.

## 4. Build your own panel

The README says to fork the parts in `src/lab/ui/`. These steps expand that.

1. Make a store for your hero, like `ditherStore.ts`: one module-level `state`, a
   `listeners` set, `emit()`, `subscribe`, `getSnapshot` and a `useYourStore()`
   hook on `useSyncExternalStore`. Add a named setter per setting group that merges a patch and emits.
2. Add `batchYourUpdates`, `snapshotYourState` and `restoreYourState` if you want
   Shuffle, Reset/Undo or a Recipe view.
3. Copy `src/lab/ui/` (`Segmented`, `SliderRow`, `Toggle`, `SectionLabel`,
   `LivePreview`, `StableText`, `pickTile.ts`) and the `lab-*` tokens, `lab-focus`
   and `input.lab-range` from `src/index.css`.
4. Write `YourPanel` like `DitherPanel`: read the store once, copy the local
   `Group` helper, and give each control a setter call. Name controls in your
   hero's words, not shader parameter names.
5. Show each pick's result with a `LivePreview` inside an `aria-pressed` tile.
   Write your own sketch module like `panelSketch.ts`. Keep previews in 2D canvas;
   the page keeps one WebGL context for the hero.
6. Write `YourPanelActions` for the header if you need commands. Copy the
   `role="status"` node and the `withUndo` pattern.
7. Mount it. In Hero Lab, render your panel and actions from `DesignPanel` (see
   "How a hero provides its panel"). In your own app, copy the shell: a fixed
   `<aside aria-label>`, a header outside the scroll, a close button, and the
   open state, focus and `inert` logic from `HeroLab`.
8. Run `npm run check`.

What stays lab-only: `HeroLab` views, `DesignToggle`, `LabToolbarTitle`,
`PerfStrip`, preview iframe sync (`initDitherSync`) and Recipe
(`LayerExplorer`, `layerSketch.ts`). Your project does not need them for a panel.

## 5. Recipe and the Design Panel

Recipe (`src/lab/LayerExplorer.tsx`, mode id `layers`) takes one template apart
into steps: Shape, Grain or Tile grid, Palette, Motion, Point sizes, Clearance,
Layout, Hover · warp. Each step writes the same store as the panel.

- HeroLab hides the panel in Recipe. Two control surfaces on one store would be
  redundant, and the steps are the interface there. No `DesignToggle` renders there.
- On mount Recipe calls `snapshotDitherState()`. On exit it calls
  `restoreDitherState(entry)`, unless another template was picked in Recipe.
- Each step row names its Design Panel group (`group` in the `ALL` list, for
  example `'Grid · Grain'`) and shows "Design Panel · {group}". If you rename a
  `Group` title, update the matching `group` string.
- Recipe reuses panel parts: `pickTile`, `speedStops`, the `Segmented` Speed control
  and `ShapePicker`. A new panel setting shows in Recipe only if you add a step
  (`StepId` in `layerSketch.ts` and an entry in `ALL`). Most settings do not need one.

## 6. Accessibility a new panel must keep

1. Focus moves in on open: `DesignPanel` focuses `closeRef` on mount when
   `focusOnMount` is true. HeroLab passes `panelToggled.current`, so page load does not move focus.
2. Focus moves back on close: when `panelOpen` turns false after a toggle and focus
   fell to `<body>`, HeroLab focuses `[data-design-toggle]`. Keep that attribute on every toggle.
3. One `role="status"` node, always in the DOM, announces Copy, Share and Undo
   results. A label change inside a button is not announced reliably.
4. Choices use `aria-pressed` (Segmented options, pick tiles, Toggle, the toolbar
   `DesignToggle`). Commands (Shuffle, Copy, Share, Reset) do not.
5. The panel is a landmark (`<aside aria-label="Design Panel">`) with an `sr-only`
   `h2`. Groups are `h4` headings from `SectionLabel`.
6. On a phone the content behind the panel is `inert`, and Escape closes the panel.
7. The close button has `aria-label`, a 24px box and a 44px hit area
   (`before:-inset-2.5`). The toggles have `aria-keyshortcuts`.
8. Previews are `aria-hidden` and stop under reduced motion.
