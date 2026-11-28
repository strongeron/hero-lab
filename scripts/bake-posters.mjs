#!/usr/bin/env node
// Bake the Canvas view's static posters: one frame per template × device.
//
//   node scripts/bake-posters.mjs [base URL]   (default http://localhost:5173/hero-lab/)
//
// Needs a running dev server, Chrome and cwebp. Writes public/posters/
// <template>-<device>.webp and a -half copy. Then bump POSTER_VERSION in
// src/lab/TemplateGallery.tsx so browsers drop the cached images.
//
// The device size is set through DevTools emulation, not --window-size:
// Chrome will not make a window narrower than about 500px, so a 390px
// window-size capture lays the hero out at 500px and crops it, and the
// mobile poster shows a cut-off header and text.

import { spawn, execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync, readFileSync, existsSync, writeFileSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join, dirname } from 'node:path'
import { fileURLToPath } from 'node:url'

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..')
const BASE = process.argv[2] ?? 'http://localhost:5173/hero-lab/'
// Same sizes as DEVICES in src/lab/PreviewCanvas.tsx. Desktop bakes at 1x,
// tablet and mobile at 2x (TemplateGallery's bakeWidth).
const DEVICES = [
  { id: 'desktop', width: 1440, height: 900, dpr: 1 },
  { id: 'tablet', width: 834, height: 1112, dpr: 2 },
  { id: 'mobile', width: 390, height: 844, dpr: 2 },
]
const SETTLE_MS = 3000
const sleep = (ms) => new Promise((r) => setTimeout(r, ms))

const chromeBin = [
  process.env.CHROME_PATH,
  '/Applications/Google Chrome.app/Contents/MacOS/Google Chrome',
  '/usr/bin/google-chrome', '/usr/bin/chromium',
].find((p) => p && existsSync(p))
if (!chromeBin) throw new Error('no Chrome found; set CHROME_PATH')

const profile = mkdtempSync(join(tmpdir(), 'hero-lab-bake-'))
const chrome = spawn(chromeBin, [
  '--headless=new', '--remote-debugging-port=0', `--user-data-dir=${profile}`,
  '--hide-scrollbars', '--no-first-run', '--enable-unsafe-swiftshader', 'about:blank',
], { stdio: 'ignore' })
const cleanup = () => { try { chrome.kill('SIGKILL') } catch { /* gone */ } rmSync(profile, { recursive: true, force: true }) }

try {
  const portFile = join(profile, 'DevToolsActivePort')
  for (let t = 0; !existsSync(portFile) || !readFileSync(portFile, 'utf8').includes('\n'); t += 100) {
    if (t > 20000) throw new Error('Chrome did not open a DevTools port')
    await sleep(100)
  }
  const port = readFileSync(portFile, 'utf8').split('\n')[0].trim()
  const page = (await (await fetch(`http://127.0.0.1:${port}/json/list`)).json()).find((t) => t.type === 'page')
  const ws = new WebSocket(page.webSocketDebuggerUrl)
  await new Promise((r, j) => { ws.onopen = r; ws.onerror = () => j(new Error('cannot open DevTools socket')) })
  let id = 0
  const pending = new Map()
  ws.onmessage = (ev) => {
    const m = JSON.parse(ev.data)
    const p = m.id != null && pending.get(m.id)
    if (!p) return
    pending.delete(m.id)
    if (m.error) p.j(new Error(m.error.message))
    else p.r(m.result)
  }
  const send = (method, params = {}) => new Promise((r, j) => { pending.set(++id, { r, j }); ws.send(JSON.stringify({ id, method, params })) })
  const evaluate = async (expression) => (await send('Runtime.evaluate', { expression, awaitPromise: true, returnByValue: true })).result.value

  // Template ids come from the app's own store, so a new template is baked too.
  await send('Page.navigate', { url: BASE })
  await sleep(SETTLE_MS)
  const ids = await evaluate(`(async () => {
    const url = performance.getEntriesByType('resource').map((e) => e.name).filter((n) => n.includes('ditherStore.ts')).pop()
    return (await import(url)).heroTemplates.map((t) => t.id)
  })()`)
  if (!ids?.length) throw new Error(`no hero templates found at ${BASE}`)

  for (const tpl of ids) {
    for (const d of DEVICES) {
      await send('Emulation.setDeviceMetricsOverride', { width: d.width, height: d.height, deviceScaleFactor: d.dpr, mobile: d.width < 768 })
      await send('Page.navigate', { url: `${BASE}?preview=1&template=${tpl}` })
      await sleep(SETTLE_MS)
      const inner = await evaluate('[innerWidth, document.documentElement.scrollWidth]')
      if (inner[0] !== d.width || inner[1] > d.width) throw new Error(`${tpl}-${d.id}: laid out at ${inner[0]}px, content ${inner[1]}px (want ${d.width})`)
      const { data } = await send('Page.captureScreenshot', { format: 'png' })
      const png = join(profile, `${tpl}-${d.id}.png`)
      writeFileSync(png, Buffer.from(data, 'base64'))
      const out = join(ROOT, 'public/posters', `${tpl}-${d.id}`)
      const w = d.width * d.dpr
      execFileSync('cwebp', ['-quiet', '-q', '82', png, '-o', `${out}.webp`])
      execFileSync('cwebp', ['-quiet', '-q', '82', '-resize', String(w / 2), '0', png, '-o', `${out}-half.webp`])
      console.log(`baked ${tpl}-${d.id} (${w}px)`)
    }
  }
  ws.close()
} finally {
  cleanup()
}
