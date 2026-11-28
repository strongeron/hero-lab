# Add a shader background or a new hero

This guide shows where a new background goes in Hero Lab, from a new motion recipe
inside the Dither hero to a whole new hero. Read [AGENTS.md](../../AGENTS.md),
[docs/architecture.md](../architecture.md), [GLOSSARY.md](../../GLOSSARY.md) and
[ADR 0001](../adr/0001-own-webgl2-renderer-for-the-tile-field.md) first. Related guides:
[design-panel.md](design-panel.md) and [use-in-your-project.md](use-in-your-project.md).

Pick the smallest level that does the job:

| Level | What you add | Files you touch |
|---|---|---|
| (a) Inside Dither | a scene template, a hero template, a palette | `src/heroes/dither/ditherStore.ts` |
| (b) Another Paper shader | a second Paper component as a layer | `DitherHero.tsx`, store, panel, sketches |
| (c) A new hero | own component, store, panel | `src/heroes/<id>/`, `src/lab/registry.ts`, lab shell |

## 1. How the lab finds a hero

`src/lab/registry.ts` holds one `HeroEntry` per hero:

```ts
export interface HeroEntry {
  id: string
  name: string
  tagline: string
  engine: 'shader' | '3d' | 'gradient'
  component: ComponentType
  applyUrlParams?: (params: URLSearchParams) => boolean
}
```

`src/lab/HeroLab.tsx` reads it once, at module load:

1. `const activeHero = getHero(params.get('hero'))` (line 23). An unknown id falls back to `heroes[0]`.
2. `activeHero.applyUrlParams?.(params)` (line 45) writes URL params into the hero's store before React mounts. It returns true for a share link (`?look=`).
3. `ActiveHero` (line 57) renders `activeHero.component` inside a `min-h-svh` div.
4. `HeroSwitcher` (line 219) links to `?hero=<id>`. It renders nothing while `heroes.length < 2`.

The entry has no `panel` and no `store` field. The lab shell imports the Dither store and
panel directly. These files do it today:

| File | What it imports from Dither |
|---|---|
| `src/lab/HeroLab.tsx` | `useDitherStore`, `initDitherSync`, `applyHeroTemplate`, `heroTemplates` |
| `src/lab/DesignPanel.tsx` | `DitherPanel`, `DitherPanelActions` |
| `src/lab/TemplateGallery.tsx` | `useDitherStore`, `applyHeroTemplate`, `heroTemplates`, `getTabSourceId` |
| `src/lab/PreviewCanvas.tsx` | `getTabSourceId` |
| `src/lab/LayerExplorer.tsx`, `layerSketch.ts` | most store setters, `panelSketch` drawing |
| `src/lab/PerfStrip.tsx` | `getDitherState`, `subscribeDitherStore`, `heroTemplates` |
| `src/lab/usePerfStats.ts` | `gpuTimer` from `tileField.ts` |

The views use the hero like this:

- **Live** mounts `ActiveHero` under `LabHeader`. The header reads `headerBg` and `button` from the store.
- **Breakpoints** (`PreviewCanvas.tsx`) loads three same-origin iframes with `?preview=1&sid=<tab>&gl=5`.
- **Canvas** (`TemplateGallery.tsx`) shows one live iframe row (`?preview=1&template=<id>&gl=5`) and a baked poster for every other template.
- **Recipe** (`LayerExplorer.tsx`) drives the real store step by step and shows one synced preview iframe.

A preview iframe runs `initDitherSync('preview', …)` and mirrors the source tab over the
`BroadcastChannel` `hero-lab-dither-sync` (`ditherStore.ts`, line 1913).
`src/content/presets.ts` holds only the header brand, nav and CTA labels (`contentPresets`,
`?preset=`). It is not part of a hero.

## 2. Inside the Dither hero

```
 ditherStore.ts (DitherState)   one store per window, useSyncExternalStore
        │  shader · pixelGrid · animation · edge · hover · composition
        ▼
 DitherHero.tsx  ── chooses a renderer (lines 613-621) ──┐
        │                                                │
        ├─ grid off ──────────────▶ Paper <Dithering>, one per layer,
        │                           screen-blended; warp path 'cells'
        ├─ grid on, colour, snap off ▶ Paper stack + CSS tile mask; path 'mask'
        └─ grid on, points or snap ─▶ TileFieldRenderer (tileField.ts)
                                      1 WebGL2 context, 2 passes; path 'gpu'
        │
        ▼
 copy block (h1, sub, response line, CTA) on top, text rects fed back for clearance
```

**Layers.** `shader.alphaLayers` is a list of `DitherAlphaLayer { color, opacity, shape }`.
On the Paper paths, `paperLayers()` mounts one `<Dithering>` per layer with `opacity > 0`,
inside a `mixBlendMode: 'screen'` wrapper. Shared props come from `sharedProps`
(`colorBack: '#000000'`, `type`, `size`, `fit: 'cover'`, `maxPixelCount`, `minPixelRatio: 1`).
The reveal (`hover.hoverLayers`) is a second stack that mounts on the first pointer move.

**Scene templates.** `sceneTemplates: Record<SceneTemplateId, SceneTemplate>` (line 716) are
motion recipes. The type allows only `shader.speed`, `shader.colorCycleSpeed` and
`animation` fields, so a scene cannot hard-code colours, shapes or the grid.

**Hero templates.** `heroTemplates: HeroTemplate[]` (line 1617) are art-directed snapshots:
`palette`, `restShapes`, `composition`, `scene`, and partial `shader`, `edge`, `hover`,
`animation`, `pixelGrid`. `applyHeroTemplate(id)` starts from `structuredClone(defaults)`
and applies the patch.

**Tile field.** `TileFieldRenderer` (`tileField.ts`, line 408) draws the Point sizes and
snapped-colour displays and the Warp on top of them. Pass 1 writes one texel per tile.
Pass 2 draws the pixels at native DPR. Its layers are `TileFieldLayer { color, opacity }`:
the GPU field uses its own `fbm` noise and ignores the layer `shape`.

**Warp and reveal.** `hoverPath` is `'gpu'`, `'mask'` or `'cells'`. On `'gpu'` the shader
draws the warp. On `'mask'` a clip-path cover and a small PNG mask (`buildWarpMask`) show the
reveal stack. On `'cells'` the reveal is clipped to whole dither cells. `WarpMode` is
`'hover' | 'roam' | 'both'`; Roam poses come from `roam.ts`.

## 3. The three levels

### (a) A new scene, template or shape inside Dither

1. **Scene.** Add the id to `SceneTemplateId`, an entry to `sceneTemplates` and the id to
   `sceneTemplateIds`. `?scene=<id>` (`urlParams.ts`) then accepts it, and Shuffle in
   `DitherPanel.tsx` can pick it from `sceneTemplateIds`.
2. **Hero template.** Append a `HeroTemplate` to `heroTemplates`. The Canvas view, the
   bake script, the Recipe cards and the smoke checks all iterate this array.
3. **Palette.** Add to `PaletteId` and `palettes`. Smoke runs the colour checks for every id.
4. **Shape.** `DitheringShape` lists all seven shapes that Paper's `Dithering` supports
   (`DitheringShapes` in `@paper-design/shaders/dist/shaders/dithering.js`). A new
   value there renders nothing. A truly new shape is level (b) with your own fragment shader.

If you change a shape list anyway, keep these in sync: `DitheringShape` (`ditherStore.ts`),
`SHAPES` (`ShapePicker.tsx`), `SHAPE_FAMILIES` (`DitherPanel.tsx`), `SHAPE_FN` and
`paperShape` (`panelSketch.ts`, the CPU sketches), `DitherShape` (`DitherBackground.tsx`)
and `SHAPES` (`fromLook.ts`).

### (b) Another Paper shader as a layer

`@paper-design/shaders-react` 0.0.82 also exports `MeshGradient`, `SmokeRing`,
`NeuroNoise`, `DotOrbit`, `DotGrid`, `SimplexNoise`, `Metaballs`, `Waves`, `PerlinNoise`,
`Voronoi`, `Warp`, `GodRays`, `Spiral`, `Swirl`, `GrainGradient`, `PulsingBorder`,
`ColorPanels`, `StaticMeshGradient`, `StaticRadialGradient`, `PaperTexture`,
`FlutedGlass`, `Water`, `ImageDithering`, `LensDistortion`, `Heatmap`, `LiquidMetal`,
`HalftoneDots`, `HalftoneCmyk`, `GemSmoke`, and `ShaderMount` (takes `fragmentShader`
and `uniforms`).

1. Mount it inside the shader container, next to the `paperLayers()` output. The container
   carries the edge, clearance and tile masks, so the new layer is masked on the Paper paths.
2. To move it with the drift, give it `data-pk` and the `data-sx/sy/fx/fy` spreads. The loop
   in `pushPaperUniformsRef` writes `u_offsetX`, `u_offsetY`, `u_rotation`, `u_scale`,
   `u_originX` and `u_originY`. Paper's shared vertex shader declares these for every shader.
3. Add the layer's settings to `DitherState`, a setter, a panel control (see
   [design-panel.md](design-panel.md)) and the share-link fields in `shareLook.ts`.
4. The GPU tile field will not show it. Either hide the layer on `pointCanvasMode`, or port
   the maths to GLSL in `tileField.ts` and record that in a new ADR.

### (c) A new hero

1. Build `src/heroes/<id>/`: `<Id>Hero.tsx`, a store with `useSyncExternalStore`,
   `<Id>Panel.tsx` and `urlParams.ts`. Copy the Dither file split.
2. Add one `HeroEntry` to `heroes` in `src/lab/registry.ts`.
3. Make the shell hero-aware. Today each file in the table in section 1 imports Dither
   directly. Move these hooks into `HeroEntry` (for example `panel`, `panelActions`,
   `templates`, `applyTemplate`, `initSync`, `useHeaderState`), or keep Canvas, Recipe and
   the perf strip Dither-only and hide them for the new hero. This is a design decision:
   write a spec in `docs/specs/` before you build it.
4. Give the new store its own `BroadcastChannel` name, so preview frames of two heroes do
   not mirror each other.

## 4. Performance rules

1. **WebGL contexts.** Chromium keeps about 16 per page and drops the oldest past that
   (`perfMonitor.ts`, `GL_BUDGET` in `DitherHero.tsx` line 552). Each Paper component is
   one context. Preview frames pass `?gl=5`; the hero must read it and keep the
   strongest layers (`budgetLayers`).
2. **One context per hero where possible.** The tile field draws everything in one
   context (ADR 0001). The reveal stack mounts on the first move and unmounts 2 s after
   the pointer leaves.
3. **Paper draws on every `setUniforms`.** `ShaderMount.setUniforms` calls
   `renderUnlessAnimating()`, which renders at once when Paper's rAF loop is off. Write
   uniforms from one loop, not from each React prop change.
4. **No per-frame React state.** Drift lives in `driftRef`. The loop writes opacities to
   the wrappers and uniforms to each mount. `setDriftTick` runs only on a scene change.
5. **Pause off screen.** An `IntersectionObserver` sets `inView`; off screen the hero reads
   `playing: false`, so `effectiveSpeed` is 0 and Paper's own rAF stops.
6. **Reduced motion holds still.** `usePrefersReducedMotion()` sets
   `spatialMotionScale = 0`: no drift, scan, wave or pulse. Colour cycling stays.
7. **Context loss.** A 3 s poll checks `isContextLost()` and bumps `glEpoch` to remount.
   It is a poll because Paper's dispose fires `webglcontextlost` too.
8. **No WebGL2.** `new TileFieldRenderer(canvas)` throws; the hero sets
   `tileFieldFailed` and shows the plain background.

Measure with the perf strip (`src/lab/PerfStrip.tsx`). It shows FPS, worst frame, blocked
time, GPU ms and live WebGL contexts (green at 8 or fewer, red at 16).
`usePerfSamples()` sets `gpuTimer.enabled` while the strip shows. `gpuTimer.ms` needs
`EXT_disjoint_timer_query_webgl2`; Safari and most phones do not have it. For React commits
per second, use `docs/perf/measure-renders.mjs`.

## 5. Make it first-class in the lab

1. **Posters.** Start a dev server on a free port, then bake:
   ```bash
   npx vite --port 5180 --strictPort
   node scripts/bake-posters.mjs http://localhost:5180/hero-lab/
   ```
   The script reads the ids from `heroTemplates` and writes
   `public/posters/<template>-<device>.webp` plus a `-half` copy. It needs Chrome and
   `cwebp`. Then bump `POSTER_VERSION` in `TemplateGallery.tsx` (line 70, now 10).
2. **Recipe.** `layerSketch.ts` defines `StepId` and `ALL_STEPS`. `stepLook()` and
   `templateSource()` turn a template into sketch layers, and `drawStep()` paints them with
   `panelSketch.ts`. A new layer kind needs a step id, a sketch function and a card in
   `LayerExplorer.tsx`. The spec is `docs/specs/2026-11-24-recipe-steps.md`.
3. **Contracts.** `design-system/layouts/hero-split.md`, `hero-centered.md` and
   `design-system/patterns/hero-copy-block.md` hash `DitherHero.tsx` and
   `ditherStore.ts` in `sourcesHash`. Any edit to those files fails `npm run check` until
   you review the contract and run
   `node scripts/design-system/check-contract.mjs --kind layout --update-sources-hash <file>`
   (use `--kind pattern` for the pattern). New lab UI reuses parts from
   `design-system/COMPONENTS.md`.
4. **Smoke.** `scripts/smoke.mjs` imports the app's own `ditherStore.ts` as
   `window.__smokeStore` and loops `hero:`, `motion:`, `warp:` and `layout:` checks over
   `heroTemplates`. A new template is tested for free. A new hero needs its own store
   import and its own checks.
5. **Glossary.** Add new domain terms to `GLOSSARY.md` ("Scene template", "Layer" and
   "Tile display" are the current entries to match).
6. **ADR.** If you change the renderer choice or add a second GPU path, add
   `docs/adr/0002-<title>.md`.
7. **Token lint.** Lab UI uses `lab-*` tokens, the hero `t-*` tokens; `npm run check` runs
   `scripts/lint-tokens.mjs`.

## 6. Ship it as a copyable component

`src/components/DitherBackground/` is the model: one file, `DitherBackground.tsx`, whose
only dependency is `@paper-design/shaders-react`, plus `fromLook.ts`
(`lookToBackgroundProps`) that turns a copied look into props. The demo page is
`dither-background.html` (`src/demo/`). It keeps the same rules: refs not state, a 24 fps
loop, `IntersectionObserver` pause, reduced motion, reveal contexts that unmount after 2 s.

It deliberately leaves out (see its [README](../../src/components/DitherBackground/README.md)):
the copy, type pair, palette names, composition, layout and button; edge and clearance;
the warp feel and Roam; grid with snap off; point-size contrast. It also has no
`TileFieldRenderer`: with the grid on it draws tiles on a 2D canvas. For a new shader, ship
the field only, keep the lab store out of it, and list what `fromLook` drops.

## 7. Checklist

- [ ] Smallest level picked: (a) store entry, (b) Paper layer, (c) new hero.
- [ ] Shape and scene lists kept in sync (section 3a).
- [ ] Contexts counted at rest and on hover; `?gl=` budget respected.
- [ ] Motion runs in one loop through refs; no per-frame React state.
- [ ] Off-screen pause and reduced motion checked.
- [ ] Perf strip read in Live and Breakpoints; WebGL stays below 16.
- [ ] Posters baked, `POSTER_VERSION` bumped.
- [ ] Recipe step and sketch added, or the step hidden on purpose.
- [ ] Contracts reviewed, `sourcesHash` refreshed; glossary and ADR updated.
- [ ] `npm run check` passes.

## 8. Prompt for a coding agent

```text
Add <describe the background> to Hero Lab. Repo root is this worktree.
Read AGENTS.md, docs/architecture.md, docs/adr/0001-own-webgl2-renderer-for-the-tile-field.md,
GLOSSARY.md and docs/guides/add-a-hero-or-shader.md first.
Pick the smallest level from the guide: (a) a sceneTemplates/heroTemplates/palettes entry in
src/heroes/dither/ditherStore.ts, (b) a Paper shader layer in DitherHero.tsx, or (c) a new
hero in src/heroes/<id>/ plus src/lab/registry.ts. Say which level and why before you edit.
Rules: respect GL_BUDGET and ?gl=; write uniforms from one loop through refs; no React state
per frame; pause off screen; hold still under prefers-reduced-motion; reuse design-system
parts and lab-*/t-* tokens. Do not start a dev server on ports 5173-5179; use
--port 5180 --strictPort. Bake posters with scripts/bake-posters.mjs against that port and
bump POSTER_VERSION. Refresh contract sourcesHash only after you review the contract.
Run npm run check. Report: status | what changed | evidence (commands run) | open questions.
```
