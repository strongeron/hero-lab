import { useSyncExternalStore } from 'react'
import { CLSThresholds, FCPThresholds, INPThresholds, LCPThresholds, TTFBThresholds } from 'web-vitals'
import { getDitherState, subscribeDitherStore, heroTemplates } from '../heroes/dither/ditherStore'
import { vitals, subscribeVitals, longTaskSupported, type VitalName } from './perfMonitor'
import { useFrameStats, usePerfSamples } from './usePerfStats'
import StableText from './ui/StableText'

export const PERF_STRIP_HEIGHT = 32

type Rating = 'good' | 'needs-improvement' | 'poor'
const tone: Record<Rating, string> = {
  good: 'text-lab-good',
  'needs-improvement': 'text-lab-warn',
  poor: 'text-lab-poor',
}
/** Same rule as web-vitals: good up to `good`, poor only above `poor`. */
const rate = (v: number, good: number, poor: number): Rating =>
  v <= good ? 'good' : v <= poor ? 'needs-improvement' : 'poor'

// Frame bands are a lab rule, not a Lighthouse or Core Web Vitals metric. They
// judge against the 60 Hz budget, so a faster screen (120 Hz, 8.3ms frames)
// always reads good and only budget misses turn a cell amber or red.
const BUDGET_MS = 1000 / 60
const FPS_GOOD = 55 // 60 fps with rAF jitter
const FPS_POOR = 30
// A frame longer than 1.5 budgets missed at least one 60 Hz vsync. Past 50ms it
// is a long-task-sized hitch (the Long Tasks API threshold).
const WORST_GOOD_MS = 1.5 * BUDGET_MS
const WORST_POOR_MS = 50
const FRAME_SOURCE = 'Lab rule from the 60 Hz frame budget (16.7ms); 120 Hz screens stay green. Not a Lighthouse or Core Web Vitals metric. The meter itself keeps frames coming, so an idle page reads the display rate. For dropped and partial frames, use Chrome DevTools > Rendering > Frame rendering stats.'

const RATING_WORD: Record<Rating, string> = { good: 'good', 'needs-improvement': 'needs improvement', poor: 'poor' }

/** `chars` reserves room for the widest value the cell shows (digits are
 *  tabular, so 1ch each), so a value going from 9 to 120 never moves the
 *  cells after it. */
function Cell({ label, value, chars, rating, title }: { label: string; value: string; chars: number; rating?: Rating; title?: string }) {
  return (
    <div className="flex items-baseline gap-1.5 shrink-0" title={title}>
      <dt className="text-lab-fg-subtle">{label}</dt>
      <dd className={`m-0 inline-block text-start font-semibold tabular-nums ${rating ? tone[rating] : 'text-lab-fg'}`} style={{ minWidth: `${chars}ch` }}>
        {value}
        {/* The colour carries the rating; this word carries it for screen readers. */}
        {rating && <span className="sr-only"> {RATING_WORD[rating]}</span>}
      </dd>
    </div>
  )
}

const Sep = () => <span aria-hidden="true" className="w-px h-3.5 bg-lab-border shrink-0" />

const sec = (v: number) => `${(v / 1000).toFixed(2)}s`
const ms = (v: number) => `${Math.round(v)}ms`
const TEMPLATE_NAMES = ['', ...heroTemplates.map((t) => t.name)]
const LOAD_ONLY = 'Measured once per page load; switching templates does not re-measure.'
/** Ratings come from web-vitals itself (m.rating), which uses these thresholds. */
const VITALS: { name: VitalName; fmt: (v: number) => string; chars: number; thresholds: readonly number[]; note: string }[] = [
  { name: 'LCP', fmt: sec, chars: 5, thresholds: LCPThresholds, note: `Core Web Vital. ${LOAD_ONLY}` },
  { name: 'INP', fmt: ms, chars: 6, thresholds: INPThresholds, note: 'Core Web Vital. Slowest interaction so far; shows – until you interact.' },
  { name: 'CLS', fmt: (v) => v.toFixed(3), chars: 5, thresholds: CLSThresholds, note: 'Core Web Vital. Largest burst of layout shifts so far.' },
  { name: 'FCP', fmt: sec, chars: 5, thresholds: FCPThresholds, note: `Diagnostic, not a Core Web Vital. ${LOAD_ONLY}` },
  { name: 'TTFB', fmt: ms, chars: 6, thresholds: TTFBThresholds, note: `Diagnostic, not a Core Web Vital. ${LOAD_ONLY} A local dev server reads faster than production.` },
]
/** Shown as cells: the two vitals that react to what you do in the lab. */
const LIVE_VITALS = new Set<VitalName>(['INP', 'CLS'])
const vitalTitle = ({ name, fmt, thresholds: [good, poor], note }: (typeof VITALS)[number]) =>
  `${name}: green ≤ ${fmt(good)}, amber ≤ ${fmt(poor)}, red > ${fmt(poor)}. ${note} Source: web.dev field thresholds (good / needs improvement / poor). Lighthouse lab scores use other curves and TBT instead of INP.`

/** Live performance strip, docked at the bottom of the viewport. Measures the
 *  TOP document only — Breakpoints and Canvas render their previews in
 *  iframes, whose own frames, tasks and contexts are not counted here. */
export default function PerfStrip({ rightOffset, inIframeView }: { rightOffset: number; inIframeView: boolean }) {
  const frame = useFrameStats()
  const s = usePerfSamples()
  // Re-render whenever a vital reports a new value.
  useSyncExternalStore(subscribeVitals, () => VITALS.map((v) => vitals[v.name]?.value ?? '').join('|'))
  // Load-only numbers and the environment, kept in the heading's tooltip: they
  // do not change while you tune a hero, so they do not earn a cell.
  const loadLine = VITALS.filter((v) => !LIVE_VITALS.has(v.name))
    .map(({ name, fmt }) => `${name} ${vitals[name] ? fmt(vitals[name]!.value) : '–'}`).join(' · ')
  const envLine = [
    `${s.canvases} canvas${s.canvases === 1 ? '' : 'es'}`,
    s.heap !== undefined && `heap ${s.heap.toFixed(0)}MB`,
    s.net && `net ${s.net.effectiveType ?? '?'}${s.net.saveData ? ' save-data' : ''}`,
  ].filter(Boolean).join(' · ')
  // Only the template name: the whole store would re-render the strip on
  // every slider tick, and the strip would then measure itself.
  const activeTemplate = useSyncExternalStore(subscribeDitherStore, () => getDitherState().activeTemplate)
  const templateName = heroTemplates.find((t) => t.id === activeTemplate)?.name

  const fpsRating: Rating | undefined = !frame ? undefined : frame.fps >= FPS_GOOD ? 'good' : frame.fps >= FPS_POOR ? 'needs-improvement' : 'poor'
  // Slow but even frames (worst close to the median) mean the browser caps
  // rAF: 30 Hz in Low Power Mode or battery saver, 1 Hz in an occluded or
  // background window. That is not the page being slow.
  const capped = !!frame && frame.fps < 33 && frame.worst < frame.p50 * 1.25

  return (
    <section
      aria-label="Performance, this tab"
      className="fixed bottom-0 left-0 z-[1001] border-t border-lab-border bg-lab-toolbar text-lab-xs text-lab-fg"
      style={{ right: rightOffset, height: PERF_STRIP_HEIGHT }}
    >
      <div className="h-full flex items-center gap-3 px-3 overflow-x-auto whitespace-nowrap">
        <span
          className="font-semibold text-lab-fg shrink-0"
          title={`${inIframeView ? 'Measures this tab’s top document. The previews here run in iframes and are not counted.' : 'Measures this tab’s top document.'}\nLoad (once per page load): ${loadLine}\n${envLine}`}
        >
          Perf <StableText className="font-normal text-lab-fg-subtle" options={['this tab', 'this tab, excl. iframes']} show={inIframeView ? 'this tab, excl. iframes' : 'this tab'} />
        </span>
        <StableText className="text-lab-fg-subtle" options={TEMPLATE_NAMES} show={templateName ?? ''} />
        <Sep />
        <dl className="m-0 flex items-center gap-3">
          <Cell
            label="FPS"
            value={frame ? frame.fps.toFixed(0) : '–'}
            chars={3}
            rating={fpsRating}
            title={`Frames per second over the last 2s; ${frame ? `median frame ${frame.p50.toFixed(1)}ms` : 'no frames: the browser has paused requestAnimationFrame'}. Green ≥ ${FPS_GOOD}, amber ≥ ${FPS_POOR}, red < ${FPS_POOR}. ${FRAME_SOURCE}`}
          />
          <Cell
            label="worst"
            value={frame ? `${frame.worst.toFixed(0)}ms` : '–'}
            chars={5}
            rating={frame ? rate(frame.worst, WORST_GOOD_MS, WORST_POOR_MS) : undefined}
            title={`Slowest frame in the last 2s. Green ≤ ${WORST_GOOD_MS.toFixed(0)}ms (no 60 Hz frame dropped), amber ≤ ${WORST_POOR_MS}ms (1–2 dropped), red above (a long-task-sized hitch). ${FRAME_SOURCE}`}
          />
          {longTaskSupported && (
            <Cell
              label="blocked"
              value={`${s.tasks.blockedMs}ms/s`}
              chars={7}
              rating={rate(s.tasks.blockedMs, 50, 250)}
              title={`${s.tasks.count} long task(s) in the last second. Blocked = each task's time past its first 50ms, the rule Lighthouse TBT uses. Green ≤ 50ms/s, amber ≤ 250ms/s, red above: a lab rule; TBT itself is summed over page load and Lighthouse calls ≤ 200ms good. Chromium only.`}
            />
          )}
          {/* undefined = the hero has not set up its timer yet: show – rather
              than adding the cell a moment later. */}
          {s.gpuSupported !== false && (
            <Cell
              label="GPU"
              value={s.gpu === undefined ? '–' : `${s.gpu.toFixed(1)}ms`}
              chars={6}
              rating={s.gpu === undefined ? undefined : rate(s.gpu, BUDGET_MS / 2, BUDGET_MS)}
              title={`GPU time of one hero frame (tile and pixel passes), from a WebGL timer query. Green ≤ ${(BUDGET_MS / 2).toFixed(1)}ms (half the 60 Hz budget), amber ≤ ${BUDGET_MS.toFixed(1)}ms, red above. A lab rule. Only the hero in this document; iframe previews are not counted. Desktop Chromium only.`}
            />
          )}
        </dl>
        <Sep />
        <dl className="m-0 flex items-center gap-3">
          {VITALS.filter((v) => LIVE_VITALS.has(v.name)).map((v) => {
            const { name, fmt, chars } = v
            const m = vitals[name]
            return <Cell key={name} label={name} value={m ? fmt(m.value) : '–'} chars={chars} rating={m?.rating} title={vitalTitle(v)} />
          })}
        </dl>
        <Sep />
        <dl className="m-0 flex items-center gap-3">
          <Cell label="WebGL" value={String(s.webgl)} chars={2} rating={rate(s.webgl, 8, 15)} title="Live WebGL contexts in this tab, also on detached canvases. Green ≤ 8, amber ≤ 15, red ≥ 16: Chromium keeps about 16 per page (may be fewer on mobile) and loses the oldest past that." />
        </dl>
        {/* Last in the strip, so appearing pushes nothing. */}
        {capped && (
          <span
            className="text-lab-fg-subtle shrink-0"
            title="Frames are even but slow: the browser caps requestAnimationFrame (30 Hz in macOS Low Power Mode or a battery saver, about 1 Hz in a covered or background window). A blank page reads the same. Bring the window to front, plug in or turn the mode off to measure."
          >
            rAF capped
          </span>
        )}
      </div>
    </section>
  )
}
