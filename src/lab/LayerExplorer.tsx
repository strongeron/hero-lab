import { useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react'
import {
  useDitherStore,
  setShaderConfig,
  setPixelGridConfig,
  setHoverConfig,
  setAnimationConfig,
  setEdgeConfig,
  setComposition,
  applyHeroTemplate,
  applySceneTemplate,
  batchDitherUpdates,
  setStableColorField,
  setCentredShapes,
  getTabSourceId,
  getDitherState,
  defaultEdgeConfig,
  defaultShaderConfig,
  centeredEdge,
  heroTemplates,
  CENTERED_SIZE_CONTRAST,
  sceneTemplates,
  grainIds,
  grainPitch,
  grainDot,
  setGrain,
  setGap,
  setPalette,
  paletteIds,
  setAlphaLayer,
  setTypePair,
  setLayoutConfig,
  typePairs,
  typePairIds,
  resolveCopy,
  type TypePairId,
  gapIds,
  gapFor,
  gridPitch,
  warpFeels,
  warpModeLabel,
  warpModeIds,
  warpModeTitle,
  warpFeelIds,
  type DitherState,
  type WarpMode,
  type DitherAnimationConfig,
  type SceneTemplateId,
  snapshotDitherState,
  speedStops,
  speedStop,
  restoreDitherState,
  palettes,
  clearanceStops,
  rimStops,
} from '../heroes/dither/ditherStore'
import { pickTile } from './ui/pickTile'
import LabToolbarTitle from './LabToolbarTitle'
import Segmented from './ui/Segmented'
import SliderRow from './ui/SliderRow'
import Toggle from './ui/Toggle'
import SectionLabel from './ui/SectionLabel'
import LivePreview from './ui/LivePreview'
import ShapePicker from '../heroes/dither/ShapePicker'
import { ALL_STEPS, BARE_SHAPE, bareLayers, drawStep, stepLook, templateSource, type StepId } from './layerSketch'

/** One template, taken apart as a progressive STACK, in build order
 *  (docs/specs/2026-11-24-recipe-steps.md).
 *
 *  Opens on the selected template's bare scene — its back colour, one shape in
 *  grey ink, default dots, held still, default edge, Split, no hover — then
 *  adds the template's settings back one at a time, form first: Shape, Grain or
 *  Tile grid, Palette, Motion, Point sizes, Clearance, Layout, Hover · warp.
 *  Each step names the Design Panel group that holds its setting and shows that
 *  group's picks; a pick changes the live hero, "Template" puts the template's
 *  own value back. Steps a template does not use are not shown. Everything
 *  drives the real store, so the live desktop hero (a synced ?preview iframe,
 *  actual WebGL) is the truth. On leaving the view the template is restored. */

const DESK = { width: 1440, height: 900 }
const PAD = 40
/** The steps column beside the hero from xl (Design Panel style, scrolls on its own).
 *  HeroLab centres the view bar beside it with the same width (RECIPE_COL). */
const TOGGLE_COL = 400

type Verdict = 'core' | 'signature' | 'situational'
// Scoped exception to "tokens only" (DESIGN.md): each badge hue names a verdict
// category, and the lab has no category tokens.
const verdictStyle: Record<Verdict, string> = {
  core: 'text-emerald-300/80 border-emerald-400/30 bg-emerald-400/10', // ds-exception: verdict hue
  signature: 'text-amber-300/80 border-amber-400/30 bg-amber-400/10', // ds-exception: verdict hue
  situational: 'text-sky-300/80 border-sky-400/30 bg-sky-400/10', // ds-exception: verdict hue
}

/** Scenes that look different on the bare base. The store has 11; on this
 *  base the other six repeat one of these: Color Flow, Falling and Sweep are
 *  pans like Gentle Drift; Breath and Breathe spin and pulse like Living;
 *  Error Sweep is a faster Radar. Their extra parts (gap pulse, tile size,
 *  colour cycling) only show with the pixel grid or outside this view, where
 *  stableColorField holds the colour still. */
const LAYER_SCENES: SceneTemplateId[] = ['solid-classic', 'gentle-drift', 'living-texture', 'orbit', 'radar-scan']

/** The Panel's Grain and Gap words, used when a step's value matches a preset. */
const GRAIN_LABELS = { fine: 'Fine', medium: 'Medium', coarse: 'Coarse', chunky: 'Chunky' }
/** A dot size as its Grain stop name: "Fine (6px dots)". */
const dotLabel = (size: number) => {
  const id = grainIds.find((g) => grainDot[g] === size)
  return id ? `${GRAIN_LABELS[id]} (${size}px dots)` : `${size}px dots`
}
const GAP_LABELS = { none: 'No gap', tight: 'Tight gap', open: 'Open gap' }
/** Pick tile, shared with the Design Panel. */
const card = `${pickTile} p-1`
/** Step thumbnails: a 16:10 mini hero (the artboard is 1440 × 900). */
const thumb = 'w-20 sm:w-28 aspect-[16/10] rounded-md border border-lab-border'
const NO_STEPS: ReadonlySet<StepId> = new Set()
/** Controls inside a step card that own their clicks. The header button stops
 *  its own click from reaching the card. */
const CONTROLS = 'button, input, select, textarea, a'
/* Before the Motion step the field holds still: Shape, Grain and Palette add
   form and material, and movement there answers no question — it only makes
   the foundation read as noise. The Motion step starts the template's motion. */
/** The look the step thumbnails draw: the template, with the live picks of
 *  the steps that are on, so a thumbnail follows a pick. */
function withPicks(t: DitherState, s: DitherState, on: ReadonlySet<StepId>): DitherState {
  let shader = t.shader, hover = t.hover, pixelGrid = t.pixelGrid, animation = t.animation, edge = t.edge
  if (on.has('shape')) shader = { ...shader, scale: s.shader.scale, alphaLayers: shader.alphaLayers.map((l, i) => ({ ...l, shape: s.shader.alphaLayers[i]?.shape ?? l.shape, opacity: s.shader.alphaLayers[i]?.opacity ?? l.opacity })) }
  if (on.has('palette')) {
    shader = { ...shader, colorBack: s.shader.colorBack, alphaLayers: shader.alphaLayers.map((l, i) => ({ ...l, color: s.shader.alphaLayers[i]?.color ?? l.color })) }
    hover = { ...hover, hoverLayers: hover.hoverLayers.map((l, i) => ({ ...l, color: s.hover.hoverLayers[i]?.color ?? l.color })) }
  }
  if (on.has('grain') || on.has('grid')) shader = { ...shader, size: s.shader.size }
  if (on.has('grid')) pixelGrid = { ...pixelGrid, cell: s.pixelGrid.cell, gap: s.pixelGrid.gap }
  if (on.has('points')) animation = { ...animation, tileSizeContrast: s.animation.tileSizeContrast }
  if (on.has('edge')) edge = { ...edge, fullPadding: s.edge.fullPadding, dissolveDepth: s.edge.dissolveDepth }
  if (on.has('hover')) hover = { ...hover, radius: s.hover.radius, mode: s.hover.mode, warpRotate: s.hover.warpRotate, warpRound: s.hover.warpRound, warpJitter: s.hover.warpJitter }
  return { ...t, shader, hover, pixelGrid, animation, edge }
}
/** The dot size before any step: a gridded template shows dots at its tile
 *  size; a grid-less one with its own size (Fine Grain) starts at the default. */
const bareDotSize = (t: DitherState) => t.pixelGrid.enabled ? t.pixelGrid.cell / t.pixelGrid.divisions : defaultShaderConfig.size
/** Step text, in the Design Panel's type: name like a Group title, value like its hints. */
const stepName = 'text-lab-sm font-medium text-lab-fg'
const stepHint = 'block mt-1 text-lab-xs leading-snug text-lab-fg-subtle'
const badge = 'w-6 h-6 grid place-items-center rounded-md font-mono tabular-nums text-lab-xs'
const badgeOn = 'bg-lab-fill-selected text-lab-fg'

/** What the motion visibly does, read from the same values DitherHero uses. */
function describeMotion(a: DitherAnimationConfig, speed: number) {
  const lb = a.loopBreakAmount > 0 ? a.loopBreak : 'none'
  const pans = a.driftX !== 0 || a.driftY !== 0 || lb === 'drift' || lb === 'orbit' || lb === 'wander'
  const spins = a.rotationDrift !== 0 || lb === 'rotate' || lb === 'orbit' || lb === 'wander'
  const scans = a.scanMode === 'oscillate' && a.scanAmplitude > 0
  const parts = [speed < 0.05 ? 'shape changes slowly' : 'shape changes']
  if (scans) parts.push('scans back and forth')
  if (pans || spins) parts.push(`field ${pans && spins ? 'pans and spins' : pans ? 'pans' : 'spins'}`)
  if (a.waveAmplitude > 0) parts.push('wave sweeps')
  if (a.pulseAmount >= 0.03) parts.push('pulses')
  if (!pans && !spins && !scans) parts.push('nothing pans or spins')
  return parts.join(' · ')
}

export default function LayerExplorer({ onHome }: { onHome?: () => void }) {
  const s = useDitherStore()
  const wrapRef = useRef<HTMLDivElement>(null)
  const [availW, setAvailW] = useState(0)
  // The template being taken apart, as applied (a store snapshot), so every
  // step can restore that template's own value for its setting.
  const target = useRef<DitherState | null>(null)
  /** Centered was applied when Recipe opened (see `centered`). */
  const centeredRef = useRef(false)
  /** The warp mode when Recipe opened (Hover / Roam / Both). */
  const warpModeRef = useRef<WarpMode>('hover')
  const t = target.current ?? s
  /** How many steps are on (0 = bare scene). Steps change only on ◀ ▶, a row
   *  click or a pick, so a pick on a lower step survives adding the next. */
  const [level, setLevel] = useState(0)
  const levelRef = useRef(0)
  /** Shape step: which layer the shape picks change. */
  const [shapeLayer, setShapeLayer] = useState(0)
  /** The last press on a step card started on one of its controls. */
  const pressOnControl = useRef(false)
  // Speed stops shared with the Design Panel; animation.speed scales every loop.
  const speed = speedStop(s.animation)?.value ?? null

  // Without the grid, the shader's own cell size shows. A gridded template
  // keeps a large size (16) that only reads through the grid, so the bare step
  // uses the grid's tile size instead: step 1 then adds the mask and nothing else.
  // A grid-less template with its own dot size (Fine Grain) starts at the
  // default size, so the Grain step shows the fine dots arrive.
  const grainUsed = !t.pixelGrid.enabled && t.shader.size !== defaultShaderConfig.size
  const bareSize = bareDotSize(t)
  const { topInset: _ti, ...bareEdge } = defaultEdgeConfig
  void _ti
  const textFlow = t.edge.mode === 'full'
  // Centered is a step when the template opens in it (Problem) or when it was
  // applied in the Design Panel before opening Recipe.
  const centered = centeredRef.current || t.composition.mode === 'centered'
  /** The look the step thumbnails draw: the target, with Centered if applied. */
  const lookSrc: typeof t = centered ? { ...t, composition: { mode: 'centered' } } : t
  const pointsLook = t.pixelGrid.enabled && t.animation.tileDisplay === 'points'
  /** The GPU tile field (points or snapped colour) samples its own noise, so
   *  layer shapes do not reach it: no Shape step (the Design Panel hides Shape too). */
  const gpuLook = t.pixelGrid.enabled && (pointsLook || t.pixelGrid.snap)
  const shapeUsed = !gpuLook && t.shader.alphaLayers.some((l) => l.shape !== BARE_SHAPE)
  const shapeNames = [...new Set(t.shader.alphaLayers.map((l) => l.shape))].join(' + ')
  const pal = palettes[t.palette]
  const sameColours = (a: { color: string }[], b: { color: string }[]) => a.length === b.length && a.every((l, i) => l.color === b[i].color)
  const clearanceLabel = clearanceStops.find((x) => x.value === t.edge.fullPadding)?.label
  const rimLabel = rimStops.find((x) => x.value === t.edge.dissolveDepth)?.label

  // ── The additive stack. `used` = the template has this layer; only used
  //    layers are steps. `on` reads the REAL store so the UI stays truthful. ──
  const pitch = gridPitch(t.pixelGrid)
  const grainId = grainIds.find((g) => grainPitch[g] === pitch)
  const gapId = gapIds.find((g) => gapFor(g, pitch) === t.pixelGrid.gap)
  // Live warp picks: the Hover step's controls change them, so read the store.
  const liveMode = s.hover.mode ?? 'hover'
  const feel = warpFeelIds.find((f) => {
    const w = warpFeels[f]
    return w.warpRotate === s.hover.warpRotate && w.warpRound === s.hover.warpRound && w.warpJitter === s.hover.warpJitter
  })
  const ownMotion = s.activeScene === t.activeScene
  // `same` = the live value is the template's own (the "Template" reset hides).
  const ALL: { id: StepId; name: string; group: string; value: string; verdict: Verdict; vlabel: string; used: boolean; same: boolean; set: (on: boolean) => void }[] = [
    {
      id: 'shape', name: 'Shape', group: 'Shape', verdict: 'core', vlabel: 'Core',
      value: `${shapeNames} · ${t.shader.alphaLayers.length} layers, screen-blended`,
      used: shapeUsed,
      // Shapes, Shape size and (before the Tile grid step) the dot size the
      // step's Grain pick sets: "Template" and on/off put all three back.
      same: s.shader.alphaLayers.every((l, i) => l.shape === t.shader.alphaLayers[i]?.shape && l.opacity === t.shader.alphaLayers[i]?.opacity) && s.shader.scale === t.shader.scale
        && (!t.pixelGrid.enabled || s.pixelGrid.enabled || s.shader.size === bareSize),
      set: (on) => {
        const now = getDitherState()
        setShaderConfig({
          // Layer visibility (the eye on each layer tile) is the step's too: every layer back.
          alphaLayers: now.shader.alphaLayers.map((l, i) => ({ ...l, shape: on ? t.shader.alphaLayers[i]?.shape ?? l.shape : BARE_SHAPE, opacity: t.shader.alphaLayers[i]?.opacity ?? l.opacity })),
          scale: t.shader.scale,
          ...(t.pixelGrid.enabled && !now.pixelGrid.enabled ? { size: bareSize } : {}),
        })
      },
    },
    {
      id: 'grain', name: 'Grain', group: 'Grid · Grain', verdict: 'core', vlabel: 'Core',
      value: `${dotLabel(t.shader.size)}, from ${dotLabel(defaultShaderConfig.size)} · no tile grid, the dither reads as one field`,
      used: grainUsed,
      same: s.shader.size === t.shader.size,
      set: (on) => setShaderConfig({ size: on ? t.shader.size : defaultShaderConfig.size }),
    },
    {
      id: 'grid', name: 'Tile grid', group: 'Grid', verdict: 'core', vlabel: 'Core',
      value: `${[grainId && `${GRAIN_LABELS[grainId]} tiles`, gapId && GAP_LABELS[gapId]].filter(Boolean).join(' · ') || 'Custom'} — ${pitch}px tiles, ${t.pixelGrid.gap}px gap, ${t.pixelGrid.radius}px radius${pointsLook ? '' : ` · ${t.pixelGrid.snap ? 'snapped colour' : 'free colour'}`}`,
      used: t.pixelGrid.enabled,
      same: s.pixelGrid.enabled,
      // Off also drops the tile renderer, which draws nothing without the grid.
      // Snapped colour is part of this step (the Grid group's Display).
      set: (on) => {
        if (on) {
          setPixelGridConfig({ ...t.pixelGrid })
          setShaderConfig({ size: t.shader.size })
        } else {
          setPixelGridConfig({ enabled: false, snap: false })
          setShaderConfig({ size: bareSize })
          setAnimationConfig({ tileDisplay: 'color' })
        }
      },
    },
    {
      id: 'palette', name: 'Palette', group: 'Palette', verdict: 'core', vlabel: 'Core',
      value: `${pal.label} · ${pal.hint} · rest and hover colours`,
      used: true,
      same: s.palette === t.palette && sameColours(s.shader.alphaLayers, t.shader.alphaLayers) && sameColours(s.hover.hoverLayers, t.hover.hoverLayers),
      set: (on) => {
        const now = getDitherState()
        const colour = (cur: typeof t.shader.alphaLayers, own: typeof t.shader.alphaLayers) =>
          on ? cur.map((l, i) => ({ ...l, color: own[i]?.color ?? l.color })) : bareLayers(cur, true, false)
        // On: the template's palette id and back colour too, so a palette pick
        // undone by "Template" no longer shows as selected.
        if (on && t.palette) setPalette(t.palette)
        if (on) setShaderConfig({ colorBack: t.shader.colorBack })
        setShaderConfig({ alphaLayers: colour(now.shader.alphaLayers, t.shader.alphaLayers) })
        setHoverConfig({ hoverLayers: colour(now.hover.hoverLayers, t.hover.hoverLayers) })
      },
    },
    {
      id: 'motion', name: 'Motion', group: '', verdict: 'core', vlabel: 'Core',
      // What the step adds: the template's own motion (the chips show the live pick).
      value: `${t.activeScene ? sceneTemplates[t.activeScene].label : 'Template motion'} · ${describeMotion(t.animation, t.shader.speed)}`,
      used: true,
      same: ownMotion && s.animation.playing,
      set: (on) => {
        if (on) applyMotion(t.activeScene)
        setAnimationConfig({ playing: on })
        // Before Motion the shapes sit centred, like the Shape tiles.
        setCentredShapes(!on)
      },
    },
    {
      id: 'points', name: 'Point sizes', group: 'Grid · Display', verdict: 'core', vlabel: 'Core',
      value: `dots grow and shrink with the field · spread ${t.animation.tileSizeSpread} · size contrast ${t.animation.tileSizeContrast ?? 0}`,
      used: pointsLook,
      same: s.pixelGrid.enabled && s.animation.tileDisplay === 'points',
      // Size contrast acts on Point sizes only, so this step owns it too.
      set: (on) => {
        if (on && !s.pixelGrid.enabled) setPixelGridConfig({ ...t.pixelGrid })
        setAnimationConfig(on
          ? { tileDisplay: 'points', tileSizeContrast: t.animation.tileSizeContrast ?? 0 }
          : { tileDisplay: 'color', tileSizeContrast: 0 })
      },
    },
    {
      id: 'edge', name: 'Clearance', group: 'Clearance', verdict: 'core', vlabel: 'Core',
      value: `field fills the hero · ${clearanceLabel ? `${clearanceLabel} (${t.edge.fullPadding}px)` : `${t.edge.fullPadding}px`} round ${t.edge.textRectMode === 'lines' ? 'each line' : 'the block'} · ${rimLabel ? `${rimLabel} rim` : `${t.edge.dissolveDepth}-row rim`}`,
      used: textFlow,
      same: s.edge.mode === t.edge.mode,
      set: (on) => {
        const { topInset: _keep, ...edge } = t.edge
        void _keep
        setEdgeConfig(on ? edge : bareEdge)
      },
    },
    {
      // After Clearance: Centered lays its line-hugging edge values over the
      // edge below it, and Split (off) puts back the template's own.
      // Every template has a layout: its own (or Centered if applied), and
      // Split / Centered picks to compare. Off = Split.
      id: 'layout', name: `Layout · ${centered ? 'Centered' : 'Split'}`, group: 'Layout', verdict: 'signature', vlabel: 'Signature',
      value: centered
        ? `copy in the middle · field flows round each line · ${centeredEdge.fullPadding}px clearance, ${centeredEdge.dissolveDepth}-row rim${pointsLook ? ` · size contrast ${t.animation.tileSizeContrast || CENTERED_SIZE_CONTRAST}` : ''}`
        : 'headline left, response and CTA right, at the bottom',
      used: true,
      same: s.composition.mode === (centered ? 'centered' : 'split')
        && (!centered || (s.edge.fullPadding === centeredEdge.fullPadding && s.edge.dissolveDepth === centeredEdge.dissolveDepth)),
      set: (on) => setComposition(on && centered ? 'centered' : 'split'),
    },
    {
      id: 'hover', name: 'Hover · warp', group: 'Hover · warp', verdict: 'signature', vlabel: 'Signature',
      value: `${warpModeLabel[liveMode]} · ${feel ? warpFeels[feel].label : 'Custom'} warp · ${s.hover.radius}px · ${liveMode === 'roam' ? 'a roaming blob' : liveMode === 'both' ? 'a roaming blob, or the pointer,' : 'hover'} reveals ${t.initialState === 'problem' ? 'fix' : 'problem'}`,
      used: t.hover.enabled,
      same: s.hover.enabled,
      set: (on) => setHoverConfig({ enabled: on }),
    },
  ]
  const STACK = ALL.filter((L) => L.used)
  // Layout is not a template part, so it is never listed as unused.
  /** Thumbnails: the template, with the picks of the steps that are on. */
  const motionAt = STACK.findIndex((L) => L.id === 'motion')
  const thumbSrc = withPicks(lookSrc, s, new Set(STACK.slice(0, level).map((L) => L.id)))
  const grainNow = grainIds.find((g) => (s.pixelGrid.enabled ? grainPitch[g] === gridPitch(s.pixelGrid) : grainDot[g] === s.shader.size)) ?? null
  const gapNow = gapIds.find((g) => gapFor(g, gridPitch(s.pixelGrid)) === s.pixelGrid.gap) ?? null
  /** Steps 1…lv on, the rest off. Only the steps that change are set, so a
   *  pick on a lower step is kept. Off runs top-down, so a step that restores
   *  values (Layout) does so before the steps under it reset theirs. */
  function applyLevel(lv: number) {
    const from = levelRef.current
    lv = Math.max(0, Math.min(STACK.length, lv))
    batchDitherUpdates(() => {
      for (let i = from - 1; i >= lv; i--) STACK[i].set(false)
      for (let i = from; i < lv; i++) STACK[i].set(true)
    })
    levelRef.current = lv
    setLevel(lv)
  }
  /** A pick on a step: turn the stack on up to that step first, so the pick shows. */
  function pickAt(id: StepId, run: () => void) {
    const i = STACK.findIndex((L) => L.id === id)
    batchDitherUpdates(() => {
      if (i >= levelRef.current) applyLevel(i + 1)
      run()
    })
  }
  /** Step 0: a scene (null = the template's own motion). Speed and play state
   *  are kept unless `speed` is given (the "Template motion" reset passes 1). */
  function applyMotion(scene: SceneTemplateId | null, speed?: number) {
    const tg = target.current
    if (!tg) return
    const { playing, speed: current, tileDisplay, tileSizeContrast } = getDitherState().animation
    batchDitherUpdates(() => {
      if (scene) applySceneTemplate(scene)
      else {
        setShaderConfig({ speed: tg.shader.speed, colorCycleSpeed: tg.shader.colorCycleSpeed })
        // tileDisplay and Size contrast belong to a step (Point sizes), not
        // motion: keep the current ones.
        setAnimationConfig({ ...tg.animation, tileDisplay, tileSizeContrast })
      }
      setAnimationConfig(speed == null ? { playing, speed: current } : { playing: true, speed })
    })
  }
  function applySpeed(v: number) {
    setAnimationConfig(v === 0 ? { playing: false } : { playing: true, speed: v })
  }
  /** Hover step controls. A pick shows the stack up to the Hover step, so the
   *  change is visible. The mode is carried to other templates (warpModeRef). */
  function pickWarp(patch: Parameters<typeof setHoverConfig>[0]) {
    pickAt('hover', () => setHoverConfig(patch))
    if (patch.mode) warpModeRef.current = patch.mode
  }
  // Load a template and strip it to its bare scene.
  function explore(id: string) {
    applyHeroTemplate(id)
    // The warp mode is a live pick like Centered: carry it into the template.
    setHoverConfig({ mode: warpModeRef.current })
    target.current = structuredClone(getDitherState())
    restoreId.current = id
    // Calm the screen-blended Color/alpha base while exploring layers — see
    // DitherState.stableColorField. applyHeroTemplate resets it, so set it after.
    setStableColorField(true)
    setAnimationConfig({ playing: true })
    // Steps are rebuilt from the new target on the next render; strip now
    // with the same rules, all layers off.
    const tg = target.current
    const gpu = tg.pixelGrid.enabled && (tg.animation.tileDisplay === 'points' || tg.pixelGrid.snap)
    const keepShapes = gpu || tg.shader.alphaLayers.every((l) => l.shape === BARE_SHAPE)
    batchDitherUpdates(() => {
      // Split first: it puts back the template's own edge, which the edge reset below then strips.
      if (tg.composition.mode === 'centered') setComposition('split')
      setShaderConfig({ alphaLayers: bareLayers(tg.shader.alphaLayers, keepShapes, false) })
      setHoverConfig({ hoverLayers: bareLayers(tg.hover.hoverLayers, true, false) })
      setPixelGridConfig({ enabled: false, snap: false })
      setShaderConfig({ size: bareDotSize(tg) })
      setAnimationConfig({ tileDisplay: 'color', tileSizeContrast: 0 })
      if (tg.edge.mode === 'full') setEdgeConfig(bareEdge)
      setHoverConfig({ enabled: false })
    })
    setAnimationConfig({ playing: false })
    setCentredShapes(true)
    levelRef.current = 0
    setLevel(0)
    setShapeLayer(0)
  }
  // On mount: take apart the selected template (Full Bleed if none).
  // On exit: the Design Panel look from before the visit comes back, unless
  // another template was picked here; then that template opens as authored.
  const restoreId = useRef<string | null>(null)
  useEffect(() => {
    const entry = snapshotDitherState()
    const entryId = s.activeTemplate ?? heroTemplates[0].id
    centeredRef.current = entry.composition.mode === 'centered'
    warpModeRef.current = entry.hover.mode ?? 'hover'
    explore(entryId)
    return () => {
      if (restoreId.current && restoreId.current !== entryId) {
        setStableColorField(false)
        setCentredShapes(false)
        applyHeroTemplate(restoreId.current)
        if (centeredRef.current) setComposition('centered')
        setHoverConfig({ mode: warpModeRef.current })
      } else restoreDitherState(entry)
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [])

  // Layout effect: measure before first paint (no jump from the fallback scale).
  useLayoutEffect(() => {
    const el = wrapRef.current
    if (!el) return
    const apply = () => setAvailW(el.clientWidth)
    apply()
    const ro = new ResizeObserver(apply)
    ro.observe(el)
    return () => ro.disconnect()
  }, [])

  // Below xl the controls sit UNDER the hero, so the hero gets the full width
  // instead of leaving a gap for a column that isn't beside it. The old formula
  // subtracted TOGGLE_COL unconditionally and floored at 360px, which on a
  // 390px viewport asked for a 360px hero inside a 310px content box — hence
  // the horizontal overflow. No floor now: narrow just means a smaller preview.
  const stacked = availW < 1280
  const heroBudget = stacked
    ? Math.max(0, availW - PAD * 2)
    : Math.max(360, availW - PAD * 2 - TOGGLE_COL)
  const scale = availW > 0 ? Math.min(1, heroBudget / DESK.width) : 0.5
  const frameSrc = useMemo(() => {
    const p = new URLSearchParams(window.location.search)
    p.set('preview', '1')
    // Bind this frame to THIS tab's source so other Hero Lab tabs on the shared
    // BroadcastChannel can't overwrite the scene the user just picked.
    p.set('sid', getTabSourceId())
    return `${window.location.pathname}?${p.toString()}`
  }, [])

  // Shared by the Layers buttons: 150ms colour, and a press scale only when
  // the viewer allows motion and the button is enabled. aria-disabled, not
  // disabled: a disabled button drops keyboard focus to <body> the moment the
  // press that disabled it lands.
  const pressable = 'cursor-pointer transition-[color,background-color,border-color,scale] duration-150 ease-out motion-safe:not-aria-disabled:active:scale-[0.96] aria-disabled:opacity-40 aria-disabled:cursor-not-allowed lab-focus'
  const smallBtn = `grid place-items-center rounded-md border border-lab-border bg-transparent text-lab-fg-muted not-aria-disabled:hover:text-lab-fg not-aria-disabled:hover:bg-lab-fill-hover ${pressable}`
  const topBtn = `text-lab-xs font-medium px-3 py-1.5 rounded-lg border border-lab-border text-lab-fg-muted not-aria-disabled:hover:text-lab-fg not-aria-disabled:hover:bg-lab-fill-hover bg-lab-fill ${pressable}`

  return (
    <div className="h-dvh flex flex-col bg-lab-canvas">
      <div className="shrink-0 z-10 h-lab-bar flex items-center justify-between gap-3 px-4 sm:px-6 border-b border-lab-border bg-lab-toolbar">
        <LabToolbarTitle
          onHome={onHome}
          view="Recipe"
        />
        {/* min-w-0 + overflow-x-auto: at 375px Speed, Bare scene and Full stack
            are wider than the bar; they scroll here instead of the page. */}
        <div className="flex items-center gap-1.5 min-w-0 overflow-x-auto">
          {/* The Design Panel's Speed control: one clock for every step. */}
          <Segmented
            size="xs"
            label="Speed"
            value={speed}
            onChange={applySpeed}
            options={speedStops.map((x) => ({ value: x.value, label: x.label }))}
          />
          <button type="button" onClick={() => level !== 0 && applyLevel(0)} aria-disabled={level === 0} className={topBtn}>Bare scene</button>
          <button type="button" onClick={() => level !== STACK.length && applyLevel(STACK.length)} aria-disabled={level === STACK.length} className={topBtn}>Full stack</button>
        </div>
      </div>

      {/* From xl the hero stays in view and only the steps column scrolls. */}
      <div ref={wrapRef} className="flex-1 min-h-0 overflow-auto overscroll-contain xl:overflow-hidden">
        {/* Stacks below xl. The hero preview keeps a fixed 1440-wide artboard
            scaled down, so side-by-side leaves the controls column no room on a
            narrow viewport — it got squeezed past the right edge and the stack
            was unreachable there. */}
        <div className="flex flex-col xl:flex-row gap-6 xl:gap-0 items-start xl:h-full p-10 xl:p-0">
          {/* Live real-shader hero */}
          <div className="shrink-0 xl:p-10">
            <div className="rounded-xl border border-lab-border overflow-hidden bg-lab-artboard shadow-lab-raised" style={{ width: DESK.width * scale, height: DESK.height * scale }}>
              <iframe
                src={frameSrc}
                title="Layer explorer — live hero"
                style={{ width: DESK.width, height: DESK.height, transform: `scale(${scale})`, transformOrigin: 'top left', border: 0, display: 'block' }}
              />
            </div>
            {/* Screen readers still hear each step change; nothing shows under the artboard. */}
            <p className="sr-only" aria-live="polite">
              Live desktop hero · real WebGL · {level === 0
                ? `bare scene: ${shapeUsed ? 'one shape' : 'template shapes'} in grey ink, held still, Split layout, default edge`
                : `step ${level} of ${STACK.length} · ${STACK[level - 1].name} added`}
            </p>
          </div>

          {/* Controls — one numbered list: step 0 is the scene, every later
              step adds one setting on top of the steps above it. */}
          <div data-recipe-steps className="w-full xl:w-[400px] xl:shrink-0 xl:ml-auto xl:h-full xl:overflow-y-auto xl:overscroll-contain xl:border-l xl:border-lab-border xl:bg-lab-panel xl:p-4 xl:pb-12 flex flex-col gap-4">
            <section>
              <SectionLabel level={2} className="mb-2">Start from</SectionLabel>
              {/* Same pick tiles as the Design Panel's "Start from"; each draws
                  its template's full stack from the template's own values. */}
              <div role="group" aria-label="Template to take apart" className="grid grid-cols-3 gap-1.5">
                {heroTemplates.map((tp) => {
                  const look = stepLook(templateSource(tp), ALL_STEPS)
                  return (
                    <button key={tp.id} type="button" aria-pressed={t.activeTemplate === tp.id} onClick={() => explore(tp.id)} className={`${card} grid gap-1`}>
                      <LivePreview className="w-full aspect-[16/10] rounded-sm" rate={0.6} draw={(ctx, time, W, H, dpr) => drawStep(ctx, time, W, H, dpr, look)} />
                      <span className="truncate px-0.5 text-lab-xs font-medium">{tp.name}</span>
                    </button>
                  )
                })}
              </div>
            </section>
            <div>
              <SectionLabel level={2} className="mb-2" action={
                <div className="flex items-center gap-1">
                  <button type="button" onClick={() => level !== 0 && applyLevel(level - 1)} aria-disabled={level === 0} className={`relative w-6 h-6 text-lab-md before:absolute before:-inset-2 ${smallBtn}`} title="Remove top layer" aria-label="Remove top layer">◀</button>
                  <span className="font-mono tabular-nums text-lab-xs text-lab-fg-subtle w-9 text-center">{level}/{STACK.length}</span>
                  <button type="button" onClick={() => level !== STACK.length && applyLevel(level + 1)} aria-disabled={level === STACK.length} className={`relative w-6 h-6 text-lab-md before:absolute before:-inset-2 ${smallBtn}`} title="Add next layer" aria-label="Add next layer">▶</button>
                </div>
              }>Steps — each adds to the output</SectionLabel>
              <div className="flex flex-col gap-2">
                {/* Step 0 — the bare scene every step builds on. */}
                {/* A click goes back to the foundation: every step off. Not a
                    data-step-name row, so step counts stay the template's steps. */}
                <button type="button" onClick={() => applyLevel(0)} aria-pressed={level === 0} data-step-bare
                  title={level === 0 ? 'The bare scene every step builds on' : 'Back to the bare scene'}
                  className={`w-full grid grid-cols-[28px_1fr_auto] gap-x-3 items-baseline text-left p-3 rounded-lg border cursor-pointer lab-focus transition-colors duration-150 ease-out ${
                    level === 0 ? 'border-lab-border-strong bg-lab-fill-selected' : 'border-lab-border bg-lab-fill hover:bg-lab-fill-hover'}`}>
                  <span className={`${badge} ${badgeOn}`}>0</span>
                  <span className="min-w-0">
                    <span className="flex items-baseline gap-2 min-h-6">
                      <span className={stepName}>Bare scene</span>
                      <span className="font-mono text-lab-2xs uppercase tracking-[0.1em] px-1.5 py-0.5 rounded-full border border-lab-border text-lab-fg-subtle">Foundation</span>
                    </span>
                    <span className={stepHint}>{shapeUsed ? 'one shape (simplex)' : 'the template shapes'} in grey ink · {grainUsed ? dotLabel(defaultShaderConfig.size) : 'dots at tile size'} · still · Split · no hover</span>
                  </span>
                  <LivePreview className={`${thumb} self-start`} rate={0} draw={(ctx, time, W, H, dpr) => drawStep(ctx, time, W, H, dpr, stepLook(thumbSrc, NO_STEPS))} />
                </button>
                {STACK.map((L, i) => {
                  const on = i < level
                  // The newest step in the stack: what the last ◀ ▶ changed.
                  const top = i === level - 1
                  const look = stepLook(thumbSrc, new Set(STACK.slice(0, i + 1).map((x) => x.id)))
                  // A thumbnail moves only once its stack includes Motion, at the hero's speed.
                  const rate = i < motionAt ? 0 : s.animation.speed
                  return (
                    // The whole card goes to the step: gaps between picks and the
                    // padding are not dead. The header button stays the keyboard
                    // target (its focus ring goes round the card). A press that
                    // starts or ends on a control (a pick, the slider) is that
                    // control's, so a slider drag released over the padding never
                    // collapses the steps after it.
                    <div key={L.id}
                      onPointerDown={(e) => { pressOnControl.current = !!(e.target as HTMLElement).closest(CONTROLS) }}
                      onClick={(e) => {
                        if (pressOnControl.current || (e.target as HTMLElement).closest(CONTROLS) || window.getSelection()?.toString()) return
                        applyLevel(i + 1)
                      }}
                      className={`cursor-pointer rounded-lg border transition-colors duration-150 ease-out has-[>button:focus-visible]:outline-2 has-[>button:focus-visible]:outline-offset-1 has-[>button:focus-visible]:outline-lab-focus ${
                        top ? 'border-lab-border-strong bg-lab-fill-selected'
                          : on ? 'border-lab-border bg-lab-fill'
                          : 'border-lab-border hover:bg-lab-fill-hover'
                      }`}>
                      {/* A click always goes to this step: steps 1…i on, later ones
                          off. ◀ or the row above steps back. */}
                      <button onClick={(e) => { e.stopPropagation(); applyLevel(i + 1) }} aria-pressed={on} aria-current={top ? 'step' : undefined}
                        title={`Show steps 0–${i + 1}`}
                        className="w-full grid grid-cols-[28px_1fr_auto] gap-3 items-baseline text-left p-3 rounded-lg cursor-pointer focus-visible:outline-none">
                        <span className={`${badge} transition-colors duration-150 ease-out ${on ? badgeOn : 'bg-lab-fill text-lab-fg-subtle'}`}>{i + 1}</span>
                        <span className="min-w-0">
                          <span className="flex items-baseline gap-2 flex-wrap min-h-6">
                            <span data-step-name className={stepName}>{L.name}</span>
                            <span className={`font-mono text-lab-2xs uppercase tracking-[0.1em] px-1.5 py-0.5 rounded-full border ${verdictStyle[L.verdict]}`}>{L.vlabel}</span>
                          </span>
                          <span className={stepHint}>{L.value}</span>
                          {L.id !== 'motion' && <span className="block mt-1 font-mono text-lab-2xs text-lab-fg-subtle">Design Panel · {L.group}</span>}
                        </span>
                        <LivePreview className={`${thumb} self-start`} rate={rate} draw={(ctx, time, W, H, dpr) => drawStep(ctx, time, W, H, dpr, look)} />
                      </button>
                      {/* The step's Design Panel picks. A pick turns the stack on up
                          to this step; "Template" puts the template's value back. */}
                      <div className="flex flex-col gap-2 pr-3 pb-3 pl-[52px] empty:hidden">
                        {/* The Design Panel's own Shape tiles. Still frames before
                            Motion, like the hero. */}
                        {L.id === 'shape' && (
                          <ShapePicker layers={s.shader.alphaLayers} layer={shapeLayer} onLayer={setShapeLayer}
                            onShape={(k, shape) => pickAt('shape', () => setAlphaLayer(k, { shape }))}
                            scale={s.shader.scale} onScale={(v) => pickAt('shape', () => setShaderConfig({ scale: v }))}
                            sketch={{ back: s.shader.colorBack, scale: s.shader.scale, spread: s.shader.alphaSpread, heroW: DESK.width, heroH: DESK.height, pitch: s.shader.size, gap: 0, radius: 0 }}
                            now={() => ({ t: 0, rotation: s.shader.rotation })} rate={0} selected={on}
                            onVisible={(k, show) => pickAt('shape', () => setAlphaLayer(k, { opacity: show ? t.shader.alphaLayers[k]?.opacity ?? 1 : 0 }))} />
                        )}
                        {/* Before the Tile grid step a gridded template draws its dots at
                            tile size (24px), which hides the shape. The panel's Grain,
                            without a grid, sets the dot size: finer dots show the shape.
                            The Tile grid step puts the template's size back. */}
                        {L.id === 'shape' && t.pixelGrid.enabled && !s.pixelGrid.enabled && (
                          <Segmented size="xs" stretch label="Grain" value={on ? (grainIds.find((g) => grainDot[g] === s.shader.size) ?? null) : null}
                            onChange={(g) => pickAt('shape', () => setGrain(g))}
                            options={grainIds.map((g) => ({ value: g, label: `${GRAIN_LABELS[g]} ${grainDot[g]}px` }))} />
                        )}
                        {(L.id === 'grain' || L.id === 'grid') && (
                          <Segmented size="xs" stretch label="Grain" value={on ? grainNow : null} onChange={(g) => pickAt(L.id, () => setGrain(g))}
                            options={grainIds.map((g) => ({ value: g, label: GRAIN_LABELS[g] }))} />
                        )}
                        {L.id === 'grid' && (
                          <Segmented size="xs" stretch label="Gap" value={on ? gapNow : null} onChange={(g) => pickAt('grid', () => setGap(g))}
                            options={gapIds.map((g) => ({ value: g, label: GAP_LABELS[g] }))} />
                        )}
                        {L.id === 'palette' && (
                          <div role="group" aria-label="Palette" className="grid grid-cols-3 gap-1.5">
                            {paletteIds.map((id) => (
                              <button key={id} type="button" aria-pressed={on && s.palette === id} onClick={() => pickAt('palette', () => setPalette(id))}
                                className={`${card} flex min-h-7 items-center gap-1.5 px-1.5 py-1`}>
                                <i className="block size-3 shrink-0 rounded-[3px]" style={{ background: palettes[id][t.initialState][0] }} />
                                <span className="truncate text-lab-xs">{palettes[id].label}</span>
                              </button>
                            ))}
                          </div>
                        )}
                        {L.id === 'motion' && (() => {
                          // "Template" is the template's own motion, so the step's
                          // default is a pick like the others. Tiles wrap in a grid
                          // (like Palette) instead of one row that scrolls.
                          const picked = !on ? null : ownMotion ? 'template' : s.activeScene
                          const scenes: { id: 'template' | SceneTemplateId; label: string }[] = [
                            { id: 'template', label: 'Template' },
                            ...LAYER_SCENES.filter((id) => id !== t.activeScene).map((id) => ({ id, label: sceneTemplates[id].label })),
                          ]
                          return (
                            <div role="group" aria-label="Scene" className="grid grid-cols-3 gap-1.5">
                              {scenes.map((x) => (
                                <button key={x.id} type="button" aria-pressed={picked === x.id}
                                  onClick={() => pickAt('motion', () => applyMotion(x.id === 'template' ? t.activeScene : x.id))}
                                  className={`${card} min-h-7 px-1.5 py-1 text-lab-xs truncate`}>{x.label}</button>
                              ))}
                            </div>
                          )
                        })()}
                        {L.id === 'layout' && (
                          <Segmented size="xs" stretch label="Layout" value={on ? s.composition.mode : null}
                            onChange={(mode) => pickAt('layout', () => setComposition(mode))}
                            options={[{ value: 'split' as const, label: 'Split' }, { value: 'centered' as const, label: 'Centered' }]} />
                        )}
                        {/* Centered fills the hero and clears the copy. Where the template
                            has no Clearance step of its own (Fine Grain, Problem), its
                            picks sit here, as the Design Panel shows them under Layout. */}
                        {L.id === 'layout' && on && s.composition.mode === 'centered' && !STACK.some((x) => x.id === 'edge') && (<>
                          <Segmented size="xs" stretch label="Clearance" value={s.edge.fullPadding} onChange={(fullPadding) => pickAt('layout', () => setEdgeConfig({ fullPadding }))}
                            options={clearanceStops.map((x) => ({ value: x.value, label: x.label }))} />
                          <Segmented size="xs" stretch label="Rim" value={s.edge.dissolveDepth} onChange={(dissolveDepth) => pickAt('layout', () => setEdgeConfig({ dissolveDepth }))}
                            options={rimStops.map((x) => ({ value: x.value, label: x.label }))} />
                        </>)}
                        {L.id === 'points' && (
                          <SliderRow label="Size contrast" value={s.animation.tileSizeContrast ?? 0} min={0} max={1} step={0.05}
                            onChange={(v) => pickAt('points', () => setAnimationConfig({ tileSizeContrast: v }))} />
                        )}
                        {L.id === 'edge' && (<>
                          <Segmented size="xs" stretch label="Clearance" value={on ? s.edge.fullPadding : null} onChange={(fullPadding) => pickAt('edge', () => setEdgeConfig({ fullPadding }))}
                            options={clearanceStops.map((x) => ({ value: x.value, label: x.label }))} />
                          <Segmented size="xs" stretch label="Rim" value={on ? s.edge.dissolveDepth : null} onChange={(dissolveDepth) => pickAt('edge', () => setEdgeConfig({ dissolveDepth }))}
                            options={rimStops.map((x) => ({ value: x.value, label: x.label }))} />
                        </>)}
                        {L.id === 'hover' && (<>
                          <Segmented size="xs" stretch label="Warp mode" value={on ? liveMode : null} onChange={(m) => pickWarp({ mode: m })}
                            options={warpModeIds.map((m) => ({ value: m, label: warpModeLabel[m], title: warpModeTitle[m] }))} />
                          <Segmented size="xs" stretch label="Warp feel" value={on ? feel ?? null : null}
                            onChange={(f) => { const { label: _l, ...w } = warpFeels[f]; void _l; pickWarp(w) }}
                            options={warpFeelIds.map((f) => ({ value: f, label: warpFeels[f].label }))} />
                          <SliderRow label="Size" value={s.hover.radius} min={40} max={400} step={10} suffix="px" onChange={(v) => pickWarp({ radius: v })} />
                        </>)}
                        {on && !L.same && L.id !== 'motion' && (
                          <button type="button" onClick={() => L.set(true)} className={`self-start h-6 px-2 text-lab-xs ${smallBtn}`}
                            title={`Back to the template's own ${L.name.toLowerCase()}`}>Template</button>
                        )}
                      </div>
                    </div>
                  )
                })}
              </div>
            </div>

            {/* Not a build step: the copy's type and the guides, to check
                alignment at any step. The Design Panel's own controls. */}
            <section className="flex flex-col gap-2">
              <SectionLabel level={2}>Type &amp; guides — check alignment</SectionLabel>
              <div role="group" aria-label="Type pair" className="grid grid-cols-4 gap-1.5">
                {([null, ...typePairIds] as (TypePairId | null)[]).map((id) => {
                  const p = id ? typePairs[id] : null
                  return (
                    <button key={id ?? 'auto'} type="button" aria-pressed={s.typePair === id} onClick={() => setTypePair(id)} title={p?.hint ?? 'The copy’s own fonts'} className={`${card} grid gap-0.5`}>
                      {/* ds-exception: a type specimen shows the face at display size, above the lab scale. */}
                      <span className="text-[20px] leading-none text-lab-fg" style={{ fontFamily: p?.headlineFont ?? resolveCopy(s.copyVariant, null).headlineFont, fontWeight: p?.headlineWeight, letterSpacing: p?.headlineTracking }}>Aa</span>
                      <span className="truncate text-lab-xs">{p?.label ?? 'Auto'}</span>
                    </button>
                  )
                })}
              </div>
              <div className="flex flex-wrap gap-1.5">
                <Toggle inline label="Layout guides" on={s.layout.showGuides} onChange={(v) => setLayoutConfig({ showGuides: v })}>Layout</Toggle>
                <Toggle inline label="Baseline guides" on={s.layout.showBaselines} onChange={(v) => setLayoutConfig({ showBaselines: v })}>Baselines</Toggle>
                <Toggle inline label="Box guides" on={s.layout.showBoxes} onChange={(v) => setLayoutConfig({ showBoxes: v })}>Boxes</Toggle>
              </div>
            </section>
          </div>
        </div>
      </div>
    </div>
  )
}
