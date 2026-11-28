import { useEffect, useState } from 'react'
import { gpuTimer } from '../heroes/dither/tileField'
import { countCanvases, longTasksLastSecond, heapUsedMB, connection } from './perfMonitor'

/** How often the strip publishes. 2 Hz: re-rendering React every frame would
 *  itself show up in the numbers it reports. */
const PUBLISH_MS = 500
const WINDOW_MS = 2000

/** Frame stats over the last 2s from a rAF loop. The loop itself keeps the page
 *  producing frames, so an idle page reads the display rate: FPS is rAF
 *  headroom, not the cost of what is drawn. null while the browser sends no
 *  frames (an occluded window can stop rAF without hiding the tab), so the
 *  strip shows – instead of a red 0 or the last value it saw. */
export type FrameStats = { fps: number; p50: number; worst: number }
export function useFrameStats() {
  const [stats, setStats] = useState<FrameStats | null>(null)
  useEffect(() => {
    const frames: { t: number; dt: number }[] = []
    let last = performance.now()
    // rAF stops while the tab is hidden; without a reset the gap would read as
    // one multi-second frame.
    const onVisibility = () => { frames.length = 0; last = performance.now() }
    document.addEventListener('visibilitychange', onVisibility)
    let raf = requestAnimationFrame(function tick(now) {
      // Same after a stall with the tab still visible (occluded window).
      if (now - last > WINDOW_MS) { frames.length = 0; last = now; raf = requestAnimationFrame(tick); return }
      frames.push({ t: now, dt: now - last })
      last = now
      while (frames.length && frames[0].t < now - WINDOW_MS) frames.shift()
      raf = requestAnimationFrame(tick)
    })
    const id = setInterval(() => {
      if (document.hidden) return
      // The window holds 2s of frames; fewer than 2 means rAF has stopped.
      if (frames.length < 2 || performance.now() - frames[frames.length - 1].t > WINDOW_MS) { setStats(null); return }
      const dts = frames.map((f) => f.dt).sort((a, b) => a - b)
      const span = frames[frames.length - 1].t - frames[0].t
      setStats({
        fps: span > 0 ? ((frames.length - 1) * 1000) / span : 0,
        p50: dts[Math.floor(dts.length / 2)],
        worst: dts[dts.length - 1],
      })
    }, PUBLISH_MS)
    return () => { cancelAnimationFrame(raf); clearInterval(id); document.removeEventListener('visibilitychange', onVisibility) }
  }, [])
  return stats
}

const sample = () => ({ ...countCanvases(), tasks: longTasksLastSecond(), heap: heapUsedMB(), net: connection(), gpu: gpuTimer.ms, gpuSupported: gpuTimer.supported })

/** Everything not frame-driven, polled at 2 Hz while the tab is visible. Turns
 *  the hero's GPU timer query on for as long as it is mounted. */
export function usePerfSamples() {
  const [s, setS] = useState(sample)
  useEffect(() => {
    gpuTimer.enabled = true
    const id = setInterval(() => { if (!document.hidden) setS(sample()) }, PUBLISH_MS)
    return () => { clearInterval(id); gpuTimer.enabled = false; gpuTimer.ms = undefined }
  }, [])
  return s
}
