import { useState } from 'react'
import type { DitherAlphaLayer, DitheringShape } from './ditherStore'
import { drawHero, type HeroSketch } from './panelSketch'
import LivePreview from '../../lab/ui/LivePreview'
import SliderRow from '../../lab/ui/SliderRow'
import Segmented from '../../lab/ui/Segmented'
import { pickTile } from '../../lab/ui/pickTile'

/** Layer shapes, in the Design Panel's order. */
export const SHAPES: DitheringShape[] = ['simplex', 'warp', 'dots', 'wave', 'ripple', 'swirl', 'sphere']

const card = `${pickTile} p-1.5`
/** Shape size stops, smallest first (Paper accepts 0.01–4). */
const SIZE_STOPS = [0.02, 0.05, 0.1, 0.25, 0.5, 1]
const hint = 'text-lab-xs leading-snug text-lab-fg-subtle'

/** The Design Panel's Shape controls: a layer pick, one live tile per shape for
 *  that layer, and Shape size. Shared by the Design Panel and Recipe's Shape step. */
export default function ShapePicker({ layers, layer, onLayer, onShape, scale, onScale, sketch, now, rate, preview = false, selected = true, onVisible }: {
  layers: DitherAlphaLayer[]
  layer: number
  onLayer: (i: number) => void
  onShape: (layer: number, shape: DitheringShape) => void
  scale: number
  onScale: (v: number) => void
  /** The hero's look for the previews (back colour, scale, tiles…). */
  sketch: Omit<HeroSketch, 'layers' | 't' | 'zoom' | 'rotation'>
  /** The hero's shape time and angle now. */
  now: () => { t: number; rotation: number }
  /** Preview clock rate (0 = still). */
  rate: number
  /** Show the "hero now, all layers" preview above the picks. */
  preview?: boolean
  /** false: no shape shows as picked (a Recipe step that is off). */
  selected?: boolean
  /** Recipe: show or hide one layer (opacity 0 or its own). Adds an eye to each layer tile. */
  onVisible?: (i: number, visible: boolean) => void
}) {
  const shown = layers.filter((l) => l.opacity > 0).length
  /** Pointer or focus on the layer picks: the preview dims the other layers. */
  const [solo, setSolo] = useState(false)
  return (
    <>
      {preview && (
        <div className="space-y-1">
          <LivePreview className="w-full h-20 rounded-md border border-lab-border" rate={rate} draw={(ctx, _time, W, H, dpr) => {
            // The whole hero width, top first: what the hero shows, all layers.
            const zoom = W / dpr / sketch.heroW
            const shown = solo ? layers.map((l, i) => (i === layer ? l : { ...l, opacity: l.opacity * 0.2 })) : layers
            drawHero(ctx, W, H, dpr, { ...sketch, ...now(), layers: shown, zoom, cy: sketch.heroH / 2 - H / dpr / zoom / 2 })
          }} />
          <p className={hint}>The hero now, all layers. Point at a layer to see it alone; the tiles set its shape.</p>
        </div>
      )}
      {/* A layer pick changes which layer the tiles edit. While the pointer or
          focus is here, the preview above dims the others. */}
      <div className="space-y-2" onPointerEnter={() => setSolo(true)} onPointerLeave={() => setSolo(false)}
        onFocus={() => setSolo(true)} onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setSolo(false) }}>
        <div role="group" aria-label="Layer to change" className="grid grid-cols-3 gap-1.5">
          {layers.map((l, i) => {
            const hidden = l.opacity <= 0
            // One control per layer: the tile picks the layer to edit; the eye in
            // its corner (a sibling, not nested) shows or hides it in the hero.
            return (
              <div key={i} className="relative">
                <button type="button" aria-pressed={layer === i} onClick={() => onLayer(i)}
                  className={`${card} w-full flex min-h-7 items-center gap-1.5 px-1.5 py-1 ${onVisible ? 'pr-7' : ''}`}>
                  <i className={`block size-3 shrink-0 rounded-[3px] transition-opacity duration-150 ease-out ${hidden ? 'opacity-25' : ''}`} style={{ background: l.color }} />
                  <span className={`truncate text-lab-xs transition-colors duration-150 ease-out ${hidden ? 'text-lab-fg-subtle line-through' : ''}`}><span className="text-lab-fg-subtle">{i + 1}</span> {l.shape}</span>
                </button>
                {onVisible && (
                  // The last layer that shows cannot be hidden: the field would be empty.
                  <button type="button" aria-pressed={!hidden} disabled={!hidden && shown === 1} onClick={() => onVisible(i, hidden)}
                    aria-label={hidden ? `Show layer ${i + 1}` : `Hide layer ${i + 1}`} title={hidden ? `Show layer ${i + 1}` : `Hide layer ${i + 1}`}
                    className="absolute right-1 top-1/2 -translate-y-1/2 grid size-6 place-items-center rounded-md text-lab-fg-subtle cursor-pointer lab-focus transition-colors duration-150 ease-out enabled:hover:text-lab-fg enabled:hover:bg-lab-fill-hover disabled:opacity-30 disabled:cursor-not-allowed">
                    <svg aria-hidden width="14" height="14" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                      {hidden
                        ? <><path d="M3 3l18 18" /><path d="M10.6 5.1A10.4 10.4 0 0 1 12 5c6 0 9.5 7 9.5 7a17 17 0 0 1-2.7 3.6M6.6 6.6A17 17 0 0 0 2.5 12S6 19 12 19a9.6 9.6 0 0 0 5.4-1.6" /><path d="M9.9 9.9a3 3 0 0 0 4.2 4.2" /></>
                        : <><path d="M2.5 12S6 5 12 5s9.5 7 9.5 7-3.5 7-9.5 7-9.5-7-9.5-7z" /><circle cx="12" cy="12" r="3" /></>}
                    </svg>
                  </button>
                )}
              </div>
            )
          })}
        </div>
        <div role="group" aria-label="Shape" className="grid grid-cols-4 gap-1.5">
          {SHAPES.map((s) => (
            <button key={s} type="button" aria-pressed={selected && layers[layer]?.shape === s} onClick={() => onShape(layer, s)} className={`${card} grid gap-1 p-1`}>
              <LivePreview className="w-full aspect-[8/5] rounded-sm" rate={rate} draw={(ctx, _time, W, H, dpr) => {
                const l = layers[layer]
                drawHero(ctx, W, H, dpr, { ...sketch, ...now(), layers: [{ color: l?.color ?? '#fff', shape: s, opacity: 1 }], zoom: W / dpr / sketch.heroW })
              }} />
              <span className="truncate px-0.5 text-lab-xs">{s}</span>
            </button>
          ))}
        </div>
      </div>
      {/* Paper's scale: lower = smaller features (it zooms out). The stops reach
          the small sizes a linear slider squeezes into its first few pixels. */}
      <SliderRow label="Shape size" value={scale} min={0.01} max={2} step={0.01} suffix="×" onChange={onScale} />
      <Segmented size="xs" stretch label="Shape size stops" value={selected && SIZE_STOPS.includes(scale) ? scale : null} onChange={onScale}
        options={SIZE_STOPS.map((v) => ({ value: v, label: `${v}×` }))} />
    </>
  )
}
