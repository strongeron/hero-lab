# Add a control people can tweak

This guide adds one new setting to the Dither hero, end to end: store, render, Design
Panel, share link, checks. The example is a hypothetical slider, `animation.sparkle`
(0–1, default 0). Do not call it "grain": [GLOSSARY.md](../../GLOSSARY.md) already uses
**Grain** for the tile pitch (`GrainId`, `setGrain`). Check the glossary for a free name.

The real precedent is `animation.tileSizeContrast`, the "Size contrast" slider (commit
`86b3b68`). Read its call sites first: `grep -rn tileSizeContrast src scripts`.

Related guides: [design-panel.md](design-panel.md) (the panel itself),
[add-a-hero-or-shader.md](add-a-hero-or-shader.md) (a new hero or shader),
[use-in-your-project.md](use-in-your-project.md) (the copyable `DitherBackground`).

## The path of one setting

```
ditherStore.ts            DitherPanel.tsx              DitherHero.tsx
interface + default  -->  Group > SliderRow  -->  setAnimationConfig  -->  emit()
                                                        |                    |
                                       BroadcastChannel (preview iframes)    |
                                       ?look= in the URL (shareLook.ts)      v
                                                                   useDitherStore()
                                                                   -> refs / frame builder
                                                                   -> tileField.ts uniform
                                                                      or Paper props
```

## 1. State: `src/heroes/dither/ditherStore.ts`

All hero state is one external store read with `useSyncExternalStore`. The panel, the
canvas and the preview iframes read the same `state`.

1. Pick the config group the setting belongs to. The groups are the interfaces
   `DitherShaderConfig`, `DitherEdgeConfig`, `DitherHoverConfig`, `DitherPixelGridConfig`,
   `DitherAnimationConfig`, `DitherLayoutConfig` and `DitherButtonConfig`, combined in
   `DitherState`. Prefer an existing group: then the share link needs no new top-level key.
2. Add the field with a doc comment that states its range and meaning:

   ```ts
   export interface DitherAnimationConfig {
     // ...
     /** Point sizes only: 0 = off, 1 = strong sparkle. */
     sparkle: number;
   }
   ```

3. Add the default to the group's default object, here `defaultAnimationConfig`. `defaults`
   copies it, and `applyHeroTemplate` starts every template from `structuredClone(defaults)`.
4. Use the group's existing setter. Do not add a new one for a plain field:

   ```ts
   export function setAnimationConfig(patch: Partial<DitherAnimationConfig>) {
     state.animation = { ...state.animation, ...patch };
     if (SCENE_ANIM_KEYS.some((k) => k in patch)) state.activeScene = null;
     emit();
   }
   ```

   If a scene template drives the value (motion, not look), add the key to
   `SCENE_ANIM_KEYS` or `SCENE_SHADER_KEYS`. Scenes are motion only. A look value stays out
   of these lists, or picking a scene resets it.
5. If a template needs its own value, set it in that entry's patch in `heroTemplates`.
6. If two setters must change together, wrap them in `batchDitherUpdates(() => { ... })`,
   as the panel's Display control does. React and the preview sync then see one state.

Older state can lack the new key. Three places merge old state onto the defaults:

- the hot-update `kept` state (near the top of the Store section);
- `configurePreviewSync`, for a preview tab that runs older code;
- `applyDitherConfig`, for Copy JSON, Shuffle looks and share links.

The first two fill only `composition`, `animation` and `hover` from the defaults. If your key
is in another group, a reader can meet `undefined`. Either add that group to both merges, or
read the value with a fallback, as the code does with `anim.tileSizeContrast ?? 0`.
`applyDitherConfig` merges every group, so it needs no change for a nested key.

Preview iframes need no extra work. `initDitherSync` sends the whole `state` over a
`BroadcastChannel` on every `emit()`, plus a 1.5 s heartbeat.

## 2. Render: `src/heroes/dither/DitherHero.tsx`

`DitherHero` reads the store once, near the top of the component:

```ts
const { shader: c, edge, composition, /* ... */ pixelGrid, animation: storeAnim, layout, button, /* ... */ } = useDitherStore()
```

The hero has two render paths. Wire the value into the path it affects:

- **GPU tile field** (Point sizes, Snapped colour, warp on top). `buildTileFrameRef.current`
  builds a `TileFieldFrame` each frame from the latest config and from refs. Add a field to
  `TileFieldFrame` in `src/heroes/dither/tileField.ts`, fill it in the builder, declare a
  uniform in the GLSL source, and set it in the draw call. Clamp it there. The real example:

  ```ts
  // DitherHero.tsx, buildTileFrameRef
  contrast: pointSizeMode ? (anim.tileSizeContrast ?? 0) : 0,
  // tileField.ts, draw
  gl.uniform1f(u.u_contrast, Math.max(0, Math.min(1, f.contrast)))
  ```

- **Paper path** (free Color/alpha display). Static values go in `sharedProps` or on the
  `<Dithering>` element in `paperLayers`. Values that move every frame go through
  `pushPaperUniformsRef.current`, which calls `mount.setUniforms(...)` on each Paper mount.

The perf rule. Motion must not go through React state:

1. Drift, time, hover and warp live in refs (`driftRef`, `clockRef`, `hoverAnim`,
   `warpShapeRef`). The loop reads them. The comment at "Drift loop" says the drift "never
   re-renders the hero".
2. A changing Paper prop costs a draw. Paper's `setUniforms()` draws at once outside its rAF
   loop ([shader review](../research/2026-11-21-shader-background-review.md), finding 3).
   Paper 0.0.82 skips that draw while the mount's own loop runs. Push uniforms from the
   drift loop only, never from a render.
3. One `<Dithering>` is one WebGL context. Browsers cap a page at about 16
   ([architecture](../architecture.md)). A new setting must not add Paper mounts.
4. A panel change may re-render once. A `useEffect` then sets `tileDirtyRef.current = true`,
   so the GPU field draws one fresh frame.

If the previews show the setting, port it to `src/heroes/dither/panelSketch.ts` (as
`pointField` in `DitherPanel.tsx` passes `contrast`). Recipe (`src/lab/LayerExplorer.tsx`,
`src/lab/layerSketch.ts`) may need it in one of its steps.

## 3. Panel UI: `src/heroes/dither/DitherPanel.tsx`

Read [DESIGN.md](../../DESIGN.md) and [AGENTS.md](../../AGENTS.md) first. The panel is
opinionated: it offers curated stops, not free values (see the comment under the imports).
Ask whether a few named stops in a `Segmented` serve better than a free slider.

1. Use a contracted part from `src/lab/ui/` ([COMPONENTS.md](../../design-system/COMPONENTS.md)):
   `SliderRow` for a bounded number, `Segmented` for a few named options, `Toggle` for an
   independent on/off, a native `<select>` past about six options. Do not rebuild them from
   class strings.
2. Put the row in an existing `Group`. `Group` is local to `DitherPanel.tsx`: a `<section>`
   that opens with `SectionLabel` (level 4) and an optional value on the right. A new
   settings group is a new `<Group title="...">`.
3. Show the row only where it has an effect. The real example sits in the Grid group:

   ```tsx
   {pointMode && (
     <SliderRow label="Size contrast" value={a.tileSizeContrast ?? 0} min={0} max={1} step={0.05}
       onChange={(v) => setAnimationConfig({ tileSizeContrast: v })} />
   )}
   ```

4. If a pick needs a picture, use `LivePreview` with a `draw` callback from `panelSketch.ts`.
   Do not mount a `<Dithering>` in the panel: it spends a WebGL context.
5. Tokens: `lab-*` utilities only (`text-lab-xs`, `text-lab-fg-subtle`, `border-lab-border`).
   No raw hex, `rgba()`, `white/NN` or `text-[Npx]`. If you must, add
   `ds-exception: <why>` on the same line or the line above, as the Type pair specimen does.
   `scripts/lint-tokens.mjs` checks this after each edit of a `.tsx` file under `src/`
   (hook in `.claude/settings.json`) and in `npm run check`.
6. The `label` is the input's accessible name, and smoke checks find controls by it. Keep
   it short and unique. Shuffle (`shuffleLooks.ts`) sets whole looks; a look without your
   key gets the default.

## 4. Sharing: Copy JSON, share links, `DitherBackground`

`src/heroes/dither/shareLook.ts` writes and reads a look. Copy JSON (`lookJson`) and the
`?look=` share link (`encodeLook`, `decodeLook`) use the same `LOOK_KEYS` list.

1. **A field inside an existing group** (`animation.sparkle`): `LOOK_KEYS` needs no change.
   An old link lacks the field; `applyDitherConfig` fills it from the defaults.
2. **A new top-level key**: add it to `DitherConfigSnapshot` (in `ditherStore.ts`), to
   `LOOK_KEYS`, and to `applyDitherConfig` if it is an object. Validate it in `decodeLook`.
3. **Version bump.** The comment says: "Bump when DitherConfigSnapshot changes shape". My
   reading, not stated in the code: bump `LOOK_VERSION` for a new top-level key, a rename,
   a removal, or a changed meaning; an added nested field with a default needs no bump. A
   bump makes every older link fail to decode. Bump the copy in
   `src/components/DitherBackground/fromLook.ts` (`const LOOK_VERSION = 3`) at the same time,
   or `lookToBackgroundProps` throws on every new look.
4. **Validation.** The URL is a trust boundary. `decodeLook` drops unknown keys, unknown ids
   and non-finite numbers (`dropNonFinite`). It does not check the type or range of nested
   fields. So clamp a number in the renderer (as `tileField.ts` does), and add a check in
   `decodeLook` for a new enum string, as it does for `composition.mode`.

**Reaching the copyable component.** `fromLook.ts` maps a look to `<DitherBackground>` props
and lists what it cannot carry in `dropped`. If the component should support the setting,
add a prop in `src/components/DitherBackground/DitherBackground.tsx` and map it with the
`num(...)` / `oneOf(...)` helpers. If not, push the key to `dropped`, as it does for
`animation.tileSizeContrast`. Details: [use-in-your-project.md](use-in-your-project.md).

## 5. Contracts and checks

Contracts in `design-system/` hash their source files (`sourcesHash`). An edit to a listed
source fails the contract check until someone reviews the contract and updates the hash.

| Contract | Sources that a new setting usually touches |
| --- | --- |
| `design-system/layouts/hero-split.md` | `DitherHero.tsx`, `ditherStore.ts` |
| `design-system/layouts/hero-centered.md` | `DitherHero.tsx`, `ditherStore.ts`, `panelSketch.ts` |
| `design-system/patterns/hero-copy-block.md` | `DitherHero.tsx`, `ditherStore.ts` (and others) |
| `design-system/components/slider-row.md` | `src/lab/ui/SliderRow.tsx`, `src/index.css` |

`DitherPanel.tsx`, `shareLook.ts`, `tileField.ts` and `fromLook.ts` are in no contract's
`sources` (checked with `grep -l` over `design-system/*/*.md`). Edit a part in `src/lab/ui/`
only if the part itself must change; then its contract applies.

1. Read the contract. If your change breaks a rule in it, update the text.
2. Refresh the hash, one kind per call:

   ```bash
   node scripts/design-system/check-contract.mjs --kind layout --update-sources-hash design-system/layouts/hero-split.md design-system/layouts/hero-centered.md
   node scripts/design-system/check-contract.mjs --kind pattern --update-sources-hash design-system/patterns/hero-copy-block.md
   ```

3. Run `npm run check:fast` while you work (typecheck, build, token lint, contracts,
   indexes). Run `npm run check` before you report done; it adds the headless smoke suite
   (about 85 s, see [validation.md](../validation.md)).
4. Add a smoke check in `scripts/smoke.mjs` if the setting has a visible rule, for example
   "shows only on Point-size templates". The suite imports the app's own store as
   `window.__smokeStore`; `store(body)` runs code against it as `S`. The real pattern:

   ```js
   await check('panel: Size contrast slider shows on Point-size templates only', async () => {
     const bad = []
     for (const tp of t.templates) {
       await store(`S.applyHeroTemplate(${JSON.stringify(tp.id)})`)
       await sleep(400)
       const has = await js(`[...document.querySelectorAll('aside[data-design-panel] label')].some((l) => l.textContent.trim() === 'Size contrast')`)
       if (has !== tp.points) bad.push(`${tp.id}: ${has ? 'shown' : 'missing'}`)
     }
     assert(!bad.length, bad.join(', '))
     return `shown on ${t.templates.filter((x) => x.points).map((x) => x.id).join(', ')}`
   })
   ```

   Run one check with `SMOKE_ONLY='Sparkle' npm run smoke`. Add a row for it to the table in
   `docs/validation.md`.
5. If the setting is a new concept, add a term to [GLOSSARY.md](../../GLOSSARY.md), with an
   `_Avoid_:` line for names it must not be confused with.

## Checklist

- [ ] The name is free in `GLOSSARY.md` and in `ditherStore.ts`.
- [ ] Field with doc comment in the right `Dither*Config`; default in its `default*Config`.
- [ ] Set through the group's setter; `SCENE_*_KEYS` only if a scene drives it.
- [ ] Readers survive a missing key (merges or `?? default`).
- [ ] Hero reads it on the right path; motion stays in refs; no new Paper mount.
- [ ] Panel previews (`panelSketch.ts`) and Recipe updated if they show it.
- [ ] Panel row uses `SliderRow` / `Segmented` / `Toggle` in a `Group`; `lab-*` tokens only.
- [ ] Share link: `LOOK_KEYS`, `decodeLook` and both `LOOK_VERSION` copies checked.
- [ ] `fromLook.ts` maps the key or lists it in `dropped`.
- [ ] Contract hashes refreshed after review; smoke check and `docs/validation.md` row added.
- [ ] `npm run check` passes.

## Prompt for a coding agent

```text
Add a new Design Panel setting to the Dither hero in Hero Lab: <name>, <type and range>,
default <value>, shown when <condition>. It changes <what the hero does>.

Follow docs/guides/add-a-control.md step by step and use animation.tileSizeContrast as
the reference (grep -rn tileSizeContrast src scripts). Read AGENTS.md, DESIGN.md and
GLOSSARY.md first. Rules:
- Store: field + doc comment in the right Dither*Config, default in default*Config,
  set it with the existing setter. Handle a missing key in older state.
- Hero: no per-frame React state; motion in refs; no new <Dithering> mount.
- Panel: reuse SliderRow / Segmented / Toggle inside a Group; lab-* tokens only.
- Share: decide LOOK_KEYS / LOOK_VERSION (both copies) / decodeLook validation, and
  map the key in fromLook.ts or add it to `dropped`. Say what you decided and why.
- Checks: refresh the touched contract hashes after review, add a smoke check, add a
  GLOSSARY.md term if the setting is a new concept, then run npm run check.
Report the files you changed and the check output.
```
