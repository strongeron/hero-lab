/**
 * lookToBackgroundProps — turn a Hero Lab look (the JSON that Copy puts on the
 * clipboard) into <DitherBackground> props.
 *
 * Copy this file next to DitherBackground.tsx. It imports nothing from the lab.
 * The input is pasted by people, so every field is checked: a wrong type, a
 * non-finite number or an unknown id is skipped and the component default
 * fills it.
 *
 * What does not carry over is returned in `dropped`, so you can see it:
 * the copy text, type pair, palette name, composition, layout, button, edge
 * and clearance, the warp feel (rotate, round, scale, jitter, error text),
 * the roaming warp (hover.mode 'roam' or 'both'), snap off (the lab's free
 * dither under a tile mask) and point-size contrast.
 */
import {
  ditherScenes,
  type DitherBackgroundProps,
  type DitherLayer,
  type DitherScene,
  type DitherSceneId,
  type DitherShaderLook,
  type DitherShape,
} from './DitherBackground'

export interface LookResult {
  props: DitherBackgroundProps
  /** Look fields the component cannot show, as `key` or `key.field`. */
  dropped: string[]
}

type Obj = Record<string, unknown>

const LOOK_VERSION = 3
const MAX_LAYERS = 8
const SHAPES: readonly DitherShape[] = ['simplex', 'warp', 'dots', 'wave', 'ripple', 'swirl', 'sphere']
const TYPES: readonly DitherShaderLook['type'][] = ['random', '2x2', '4x4', '8x8']
const LOOP_BREAKS: readonly DitherScene['loopBreak'][] = ['none', 'rotate', 'drift', 'orbit', 'wander']
const LAB_ONLY = ['activeTemplate', 'initialState', 'palette', 'typePair', 'composition', 'copyVariant', 'edge', 'layout', 'button']

const obj = (v: unknown): Obj | null => (v && typeof v === 'object' && !Array.isArray(v) ? (v as Obj) : null)
const num = (v: unknown, lo: number, hi: number) =>
  typeof v === 'number' && Number.isFinite(v) ? Math.min(hi, Math.max(lo, v)) : undefined
const hex = (v: unknown) => (typeof v === 'string' && /^#([0-9a-f]{3}|[0-9a-f]{6})$/i.test(v) ? v : undefined)
const oneOf = <T>(list: readonly T[], v: unknown) => (list.includes(v as T) ? (v as T) : undefined)
const times = (v: number | undefined, k: number) => (v === undefined ? undefined : v * k)
/** Drop undefined fields, so a spread does not overwrite a default. */
const defined = <T extends object>(o: T) =>
  Object.fromEntries(Object.entries(o).filter(([, v]) => v !== undefined)) as Partial<T>

function layersOf(v: unknown, key: string, dropped: string[]): DitherLayer[] | undefined {
  if (!Array.isArray(v)) return undefined
  const out: DitherLayer[] = []
  v.slice(0, MAX_LAYERS).forEach((raw, i) => {
    const l = obj(raw)
    const color = hex(l?.color)
    const opacity = num(l?.opacity, 0, 1)
    if (!color || opacity === undefined) dropped.push(`${key}[${i}]`)
    else out.push({ color, opacity, shape: oneOf(SHAPES, l?.shape) ?? 'simplex' })
  })
  if (v.length > MAX_LAYERS) dropped.push(`${key}[${MAX_LAYERS}+]`)
  return out.length ? out : undefined
}

/** @throws Error when the input is not a look object or has another version. */
export function lookToBackgroundProps(input: unknown): LookResult {
  const look = obj(input)
  if (!look) throw new Error('A look is a JSON object, like the one Copy puts on the clipboard.')
  if ('_ditherConfig' in look && look._ditherConfig !== LOOK_VERSION) {
    throw new Error(`This reads look version ${LOOK_VERSION}; the JSON says ${String(look._ditherConfig)}.`)
  }
  const dropped = LAB_ONLY.filter((k) => k in look)
  const props: DitherBackgroundProps = {}

  // Colour layers, background and texture.
  const sh = obj(look.shader)
  if (sh) {
    props.layers = layersOf(sh.alphaLayers, 'shader.alphaLayers', dropped)
    props.background = hex(sh.colorBack)
    const size = num(sh.size, 1, 256)
    props.shader = defined({
      type: oneOf(TYPES, sh.type),
      size: size === undefined ? undefined : Math.round(size),
      scale: num(sh.scale, 0.01, 10),
      rotation: num(sh.rotation, -3600, 3600),
      layerSpread: num(sh.alphaSpread, 0, 1),
    })
  }

  // Motion. An unedited lab scene that the component also has keeps its id
  // (the lab clears activeScene on any motion edit). Otherwise pass the values.
  const an = obj(look.animation) ?? {}
  const rate = num(an.speed, 0, 10) ?? 1
  if (an.playing === false) props.paused = true
  if (typeof look.activeScene === 'string' && Object.hasOwn(ditherScenes, look.activeScene) && rate === 1) {
    props.scene = look.activeScene as DitherSceneId
  } else if (sh || obj(look.animation)) {
    const m = (v: unknown) => num(v, -100, 100)
    // The lab's Speed multiplies every rate; the component has no Speed, so it
    // is folded into the rates here.
    props.scene = defined<Partial<DitherScene>>({
      speed: times(m(sh?.speed), rate),
      colorCycleSpeed: times(m(sh?.colorCycleSpeed), rate),
      driftX: times(m(an.driftX), rate),
      driftY: times(m(an.driftY), rate),
      rotationDrift: times(m(an.rotationDrift), rate),
      pulseAmount: m(an.pulseAmount),
      pulseSpeed: times(m(an.pulseSpeed), rate),
      // The lab scans only in 'oscillate' mode; the component scans when the amplitude is above 0.
      scanAmplitude: an.scanMode === 'oscillate' ? m(an.scanAmplitude) : 0,
      scanSpeed: times(m(an.scanSpeed), rate),
      scanAngle: m(an.scanAngle),
      waveAmplitude: m(an.waveAmplitude),
      waveSpeed: times(m(an.waveSpeed), rate),
      waveAngle: m(an.waveAngle),
      loopBreak: oneOf(LOOP_BREAKS, an.loopBreak),
      loopBreakAmount: times(num(an.loopBreakAmount, 0, 1), rate),
      tileSizeSpread: num(an.tileSizeSpread, 0, 1),
      tileSizeSpeed: times(m(an.tileSizeSpeed), rate),
      tileSizeNoise: num(an.tileSizeNoise, 0.1, 10),
    })
  }

  // Pixel grid. The lab divides a master `cell` into `divisions` pieces per
  // axis: pitch = round(cell / divisions), whole px, at least 2. Gap and
  // radius are whole px, clamped to the piece the same way the lab does.
  const pg = obj(look.pixelGrid)
  if (pg?.enabled === false) props.grid = false
  else if (pg) {
    const cell = Math.max(1, Math.round(num(pg.cell, 1, 1024) ?? 96))
    const divisions = Math.max(1, Math.round(num(pg.divisions, 1, 64) ?? 4))
    const size = Math.max(2, Math.round(cell / divisions))
    const gap = Math.min(Math.round(num(pg.gap, 0, 1024) ?? 6), size - 1)
    const radius = Math.min(Math.round(num(pg.radius, 0, 1024) ?? 40), (size - gap) / 2)
    props.grid = { size, gap, radius }
    if (pg.snap === false && an.tileDisplay !== 'points') dropped.push('pixelGrid.snap')
  }
  if (an.tileDisplay === 'points' || an.tileDisplay === 'color') props.renderer = an.tileDisplay
  if (an.tileDisplay === 'points' && (num(an.tileSizeContrast, 0, 1) ?? 0) > 0) dropped.push('animation.tileSizeContrast')

  // Hover reveal. The component reveals under the pointer only.
  const hv = obj(look.hover)
  if (hv?.enabled === false) props.reveal = false
  else if (hv) {
    props.reveal = defined({ layers: layersOf(hv.hoverLayers, 'hover.hoverLayers', dropped), radius: num(hv.radius, 0, 2000) })
    if (hv.mode === 'roam' || hv.mode === 'both') dropped.push('hover.mode')
    for (const k of ['warpRotate', 'warpRound', 'warpScale', 'warpJitter', 'warpErrorText']) if (k in hv) dropped.push(`hover.${k}`)
  }

  return { props: defined(props), dropped }
}
