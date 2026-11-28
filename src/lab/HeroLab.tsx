import { lazy, Suspense, useEffect, useLayoutEffect, useRef, useState } from 'react'
import { fontPairs } from '../themes/fonts'
import { useDitherStore, getDitherState, subscribeDitherStore, setEdgeConfig, initDitherSync, applySceneTemplate, setPixelGridConfig, setAnimationConfig, setInitialState, applyHeroTemplate, heroTemplates, sceneTemplates } from '../heroes/dither/ditherStore'
import { heroes, getHero } from './registry'
import { getContentPreset } from '../content/presets'
import { encodeLook } from '../heroes/dither/shareLook'
import SiteFooter from '../components/SiteFooter'
import { prefersLessData } from '../utils/network'
import PreviewCanvas from './PreviewCanvas'
import TemplateGallery from './TemplateGallery'
import DesignToggle from './ui/DesignToggle'
import PerfStrip, { PERF_STRIP_HEIGHT } from './PerfStrip'
import Segmented from './ui/Segmented'

// Split out of the first chunk (slow-connection audit, fix 3): the Design Panel
// (with DitherPanel, about 90 KB raw) and the Layers view are not needed to
// paint the hero. Canvas and Breakpoints stay in the main chunk: Canvas is
// the first-visit view, and a lazy chunk there would add a round trip.
const DesignPanel = lazy(() => import('./DesignPanel'))
const LayerExplorer = lazy(() => import('./LayerExplorer'))

const params = new URLSearchParams(window.location.search)
const activeHero = getHero(params.get('hero'))
const preset = getContentPreset(params.get('preset'))
/** True when this window is a breakpoint-preview iframe: bare hero, no lab
 *  chrome, store mirrored from the main window. */
const isPreviewFrame = params.get('preview') === '1'
/** Template a preview frame is pinned to (Canvas view artboards). */
const previewTemplate = params.get('template')
/** Independent config pins for a preview frame (docs real-preview gallery):
 *  ?preview=1&scene=<id>&grid=0|1&tile=color|points&state=problem|fix.
 *  When any is present the frame applies them locally and does NOT sync. */
const pinScene = params.get('scene')
const pinGrid = params.get('grid')
const pinTileParam = params.get('tile')
const pinTile = pinTileParam === 'color' || pinTileParam === 'points' ? pinTileParam : null
const pinState = params.get('state') as 'problem' | 'fix' | null
const isPinnedPreview = isPreviewFrame && !!(pinScene || pinGrid || pinTile || pinState)
/** Source tab this preview binds to. Set by same-tab previews (Layers) so the
 *  frame ignores other Hero Lab tabs broadcasting on the shared channel. */
const previewSourceId = params.get('sid')

// Mutate the active hero's store from the URL before React mounts.
/** True when the URL carried a whole look (a share link): first load keeps it. */
const lookFromUrl = activeHero.applyUrlParams?.(params) ?? false

const VIEW_MODES = ['live', 'breakpoints', 'templates', 'layers'] as const
const isViewMode = (v: string | null): v is ViewMode => (VIEW_MODES as readonly (string | null)[]).includes(v)

/** Docked Design Panel width (DesignPanel is `sm:w-80`): the layout offsets
 *  the hero by this much so the panel pushes content instead of covering it. */
const PANEL_WIDTH = 320
/** Recipe's steps column from xl (TOGGLE_COL in LayerExplorer, a lazy chunk). */
const RECIPE_COL = 400
const PANEL_OPEN_KEY = 'design-panel:open'

function ActiveHero() {
  const Hero = activeHero.component
  return (
    <div className="min-h-svh">
      <Hero />
    </div>
  )
}

function LabHeader({ headerBg, rightOffset, button }: { headerBg: 'transparent' | 'solid'; rightOffset: number; button: { radius: number; uppercase: boolean } }) {
  const [menuOpen, setMenuOpen] = useState(false)
  useEffect(() => {
    if (!menuOpen) return
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setMenuOpen(false) }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [menuOpen])
  const bgClass = headerBg === 'solid'
    // ds-exception: --color-t-border is only themed for terminal themes, so on a dark palette it would draw a dark line.
    ? 'bg-t-bg border-b border-white/10'
    : 'bg-transparent'
  // Header buttons follow the shared CTA styling (corner radius + caps) and
  // carry the active template's display face — brand and action surfaces should
  // share the hero's character instead of sitting in neutral UI type. Nav links
  // take the pair's body sans (--font-hero-body), not the display face: at nav
  // size a display face (a hairline serif especially) stops scanning as
  // navigation, and a fixed Inter beside the pair's sans buttons read as two
  // lookalike sans-serifs.
  const brandFont = 'var(--font-hero-display, inherit)'
  // CTAs read from their own var so a template whose display face goes weak at
  // button size can opt them out while the wordmark keeps the character.
  const btnStyle: React.CSSProperties = { borderRadius: button.radius, textTransform: button.uppercase ? 'uppercase' : undefined, fontFamily: 'var(--font-hero-cta, inherit)' }
  const navStyle: React.CSSProperties = { fontFamily: 'var(--font-hero-body, inherit)' }

  return (
    <header
      className={`fixed top-0 left-0 z-40 h-lab-bar transition-colors duration-300 ${bgClass}`}
      style={{ right: rightOffset }}
      // The demo site's links go nowhere: without this a click adds '#' to the
      // shareable URL and jumps to the top.
      onClickCapture={(e) => { if ((e.target as Element).closest('a[href="#"]')) e.preventDefault() }}
    >
      <div className="max-w-[1440px] h-full mx-auto px-5 sm:px-8 xl:px-16 flex items-center justify-between">
        <a href="#" className="flex items-center gap-3 shrink-0 no-underline text-t-headline">
          {/* Fixed, not the generative BrandMark. ACME is a demo *brand*: a
              mark that redraws itself per visit isn't one, and it left the
              live view disagreeing with the gallery's baked posters. Only the
              wordmark's face follows the template. */}
          <span className="relative grid size-7 place-items-center rounded-lg border border-t-border-strong bg-t-bg-surface overflow-hidden">
            <span className="absolute inset-0 opacity-70" style={{
              background: 'radial-gradient(circle at 30% 20%, var(--color-t-cta-bg), transparent 55%)',
            }} />
            <span className="relative block size-2.5 rounded-sm bg-current rotate-45" />
          </span>
          <span className="text-hero-brand font-semibold tracking-[-0.03em]" style={{ fontFamily: brandFont }}>
            {preset.brand}
          </span>
        </a>

        <nav aria-label="Site" className="hidden xl:flex items-center">
          {preset.navLinks.map((link) => (
            <a
              key={link.label}
              href="#"
              style={navStyle}
              className="text-base no-underline py-2 px-2 xl:px-3 transition-colors whitespace-nowrap select-none cursor-pointer text-t-body hover:text-t-headline"
            >
              {link.label}
              {link.dropdown && (
                <svg
                  aria-hidden="true"
                  className="inline-block pb-0.5 ml-2 w-auto h-[0.625rem] text-t-muted"
                  viewBox="0 0 448 512"
                  fill="currentColor"
                >
                  <path d="M201.4 374.6c12.5 12.5 32.8 12.5 45.3 0l160-160c12.5-12.5 12.5-32.8 0-45.3s-32.8-12.5-45.3 0L224 306.7 86.6 169.4c-12.5-12.5-32.8-12.5-45.3 0s-12.5 32.8 0 45.3l160 160z" />
                </svg>
              )}
            </a>
          ))}
        </nav>

        <div className="hidden xl:flex items-center gap-4 shrink-0">
          <a
            href="#"
            style={btnStyle}
            className="text-base no-underline px-5 py-1.5 transition-colors whitespace-nowrap text-t-cta2-text border border-t-border-strong bg-transparent hover:bg-t-bg-surface"
          >
            {preset.signIn}
          </a>
          <a
            href="#"
            style={btnStyle}
            className="text-base font-semibold no-underline px-5 py-1.5 border transition-colors whitespace-nowrap text-t-cta-text bg-t-cta-bg border-t-cta-bg hover:opacity-90"
          >
            {preset.cta}
          </a>
        </div>

        {/* Mobile / tablet (< xl): compact CTAs + hamburger. Sign in fits from
            md up; on phones it lives in the menu instead. */}
        <div className="flex xl:hidden items-center gap-2.5">
          <a
            href="#"
            style={btnStyle}
            className="hidden md:block text-hero-nav no-underline px-4 py-1.5 border transition-colors whitespace-nowrap text-t-cta2-text border-t-border-strong bg-transparent hover:bg-t-bg-surface"
          >
            {preset.signIn}
          </a>
          <a
            href="#"
            style={btnStyle}
            className="text-hero-nav font-semibold no-underline px-4 py-1.5 border transition-colors whitespace-nowrap text-t-cta-text bg-t-cta-bg border-t-cta-bg hover:opacity-90"
          >
            {preset.cta}
          </a>
          <button
            onClick={() => setMenuOpen((v) => !v)}
            aria-label={menuOpen ? 'Close menu' : 'Open menu'}
            aria-expanded={menuOpen}
            aria-controls="site-menu"
            className="grid size-9 place-items-center rounded-lg border border-t-border-strong bg-transparent text-t-headline cursor-pointer transition-colors hover:bg-t-bg-surface"
          >
            <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round">
              {menuOpen
                ? <path d="M18 6L6 18M6 6l12 12" />
                : <path d="M4 7h16M4 12h16M4 17h16" />}
            </svg>
          </button>
        </div>
      </div>

      {/* Dropdown menu — absolutely positioned below the bar so the header's
          measured height (which drives the dot field's Top start) never moves. */}
      {menuOpen && (
        // ds-exception: hero menu sheet; t-border is not themed for palettes, and there is no hero shadow token.
        <div id="site-menu" className="xl:hidden absolute top-full left-0 right-0 bg-t-bg border-b border-white/10 shadow-[0_16px_40px_rgba(0,0,0,0.45)]">
          <nav aria-label="Site menu" className="max-w-[1440px] mx-auto px-5 sm:px-8 py-2 flex flex-col">
            {preset.navLinks.map((link) => (
              <a
                key={link.label}
                href="#"
                style={navStyle}
                /* ds-exception: menu row divider, same reason as the sheet border above. */
                className="text-base no-underline py-3 text-t-body hover:text-t-headline border-b border-white/5 transition-colors"
              >
                {link.label}
              </a>
            ))}
            <a href="#" style={navStyle} className="md:hidden text-base no-underline py-3 text-t-cta2-text hover:text-t-headline transition-colors">
              {preset.signIn}
            </a>
          </nav>
        </div>
      )}
    </header>
  )
}

/** Switch heroes by navigating to `?hero=<id>`. Renders only when there is more
 *  than one hero — a one-item switcher is noise. Adding a second registry entry
 *  lights this up automatically. */
function HeroSwitcher({ bottom }: { bottom: number }) {
  if (heroes.length < 2) return null
  return (
    <div style={{ bottom }} className={`fixed left-4 z-[1002] flex items-center gap-1 p-1 rounded-full border backdrop-blur-xl bg-lab-surface border-lab-border shadow-lab-float`}>
      {heroes.map((h) => {
        const active = h.id === activeHero.id
        const url = new URL(window.location.href)
        url.searchParams.set('hero', h.id)
        return (
          <a
            key={h.id}
            href={url.pathname + url.search}
            title={h.tagline}
            aria-current={active ? 'page' : undefined}
            className={`text-lab-sm font-medium px-3 py-1.5 rounded-full no-underline transition-colors lab-focus ${
              active ? 'bg-lab-fill-selected text-lab-fg' : 'text-lab-fg-muted hover:text-lab-fg hover:bg-lab-fill-hover'
            }`}
          >
            {h.name}
          </a>
        )
      })}
    </div>
  )
}

type ViewMode = 'live' | 'breakpoints' | 'templates' | 'layers'

const VIEW_OPTIONS: { value: ViewMode; label: string }[] = [
  { value: 'live', label: 'Live' },
  { value: 'breakpoints', label: 'Breakpoints' },
  { value: 'templates', label: 'Canvas' },
  { value: 'layers', label: 'Recipe' },
]

export default function HeroLab() {
  const fontPair = fontPairs['jakarta-dm']
  const heroState = useDitherStore()
  // Open by default from `sm` up; the choice persists per browser. On a phone
  // the panel covers the whole page, so a first visit starts with it closed.
  const [panelOpen, setPanelOpen] = useState(() => {
    const phone = window.matchMedia('(max-width: 639px)').matches
    try {
      const saved = localStorage.getItem(PANEL_OPEN_KEY)
      return saved === null ? !phone : saved !== '0'
    } catch { return !phone }
  })
  useEffect(() => {
    try { localStorage.setItem(PANEL_OPEN_KEY, panelOpen ? '1' : '0') } catch { /* private mode */ }
  }, [panelOpen])
  // True once the person opens or closes the panel, so focus follows their
  // action (into the panel on open, back to the Design toggle on close) but
  // never moves on page load.
  const panelToggled = useRef(false)
  const togglePanel = (next: boolean | ((open: boolean) => boolean)) => {
    panelToggled.current = true
    setPanelOpen(next)
  }
  useEffect(() => {
    if (panelOpen || !panelToggled.current) return
    // The close button unmounted with the panel, so focus fell to <body>.
    const active = document.activeElement
    if (!active || active === document.body) document.querySelector<HTMLElement>('[data-design-toggle]')?.focus()
  }, [panelOpen])
  // Read on first render, not in the effect: initialising to false gives a
  // phone one frame with the 320px desktop offset applied.
  const [isNarrow, setIsNarrow] = useState(() => window.matchMedia('(max-width: 639px)').matches)
  // Recipe puts its steps column beside the hero from xl (1280px).
  const [isXl, setIsXl] = useState(() => window.matchMedia('(min-width: 1280px)').matches)
  useEffect(() => {
    const mq = window.matchMedia('(min-width: 1280px)')
    const sync = () => setIsXl(mq.matches)
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])
  // Canvas is the starter page: a first-time visitor lands on the gallery of
  // artboards, which shows what the lab is (many looks, three breakpoints each)
  // rather than dropping them into one hero with no context for it. A returning
  // visitor keeps whatever view they last used.
  const [viewMode, setViewMode] = useState<ViewMode>(() => {
    // A share link's view wins over the one this browser used last.
    const fromUrl = params.get('view')
    if (isViewMode(fromUrl)) return fromUrl
    try {
      const saved = localStorage.getItem('hero-lab-view-mode')
      if (isViewMode(saved)) return saved
    } catch { /* storage blocked: fall through to the default */ }
    // Canvas loads 3 live iframes and the poster grid (about 0.8 MB more
    // than Live). With Save-Data or a slow connection, start on Live instead.
    return prefersLessData() ? 'live' : 'templates'
  })
  // The Layers tab is a single stack-only surface: the progressive stack IS the
  // interface there, so the Design Panel would be a redundant second control
  // surface writing the same store. Hide it (and drop its layout offset) while
  // in Layers; panelOpen is preserved so the panel returns on other views.
  const showPanel = panelOpen && viewMode !== 'layers'
  // Below `sm` the panel goes full-width and overlays instead of sitting beside
  // the content, so no offset — shifting the canvas by 320px there would push
  // the thing being edited off-screen behind the panel.
  const panelOffset = showPanel && !isNarrow ? PANEL_WIDTH : 0
  // The perf strip is always shown; the bottom chrome sits above it.
  const chromeBottom = 16 + PERF_STRIP_HEIGHT

  useEffect(() => {
    const mq = window.matchMedia('(max-width: 639px)')
    const sync = () => setIsNarrow(mq.matches)
    sync()
    mq.addEventListener('change', sync)
    return () => mq.removeEventListener('change', sync)
  }, [])
  // A layout effect so the store is set up before any child view's effects
  // run. As a plain effect it ran after them (parent effects run last), so a
  // page that loaded straight into Layers reset to the bare scene and then
  // had the first template laid over it.
  useLayoutEffect(() => {
    if (isPinnedPreview) {
      // Independent real preview — apply pinned config, no cross-window sync.
      if (pinState) setInitialState(pinState)
      // Same guard as urlParams: an unknown ?scene= would throw in the store.
      if (pinScene && Object.prototype.hasOwnProperty.call(sceneTemplates, pinScene)) applySceneTemplate(pinScene as Parameters<typeof applySceneTemplate>[0])
      if (pinTile) setAnimationConfig({ tileDisplay: pinTile, playing: true })
      if (pinGrid != null) setPixelGridConfig({ enabled: pinGrid === '1' })
      return
    }
    initDitherSync(isPreviewFrame ? 'preview' : 'source', isPreviewFrame ? previewTemplate : null, isPreviewFrame ? previewSourceId : null)
    // On a fresh load the main window has no active template, so nothing plays
    // and the gallery shows every artboard static. Select + animate the FIRST
    // template so the initial hero is a real, playing template; the gallery then
    // animates only it and keeps the rest paused (one live WebGL context, not N).
    // Skipped on HMR because the persisted store already has an active template.
    if (!isPreviewFrame && !lookFromUrl && !heroState.activeTemplate && heroTemplates.length > 0) {
      applyHeroTemplate(heroTemplates[0].id)
    }
  }, [])
  useEffect(() => {
    try { localStorage.setItem('hero-lab-view-mode', viewMode) } catch { /* ignore */ }
  }, [viewMode])
  // Share link: keep the address bar on the current look and view, so copying
  // the URL shares exactly what is on screen. Paused in Recipe, which strips
  // the look to the bare scene while it is open. replaceState, so Back does
  // not walk through every change; written only when the URL would change.
  useEffect(() => {
    if (isPreviewFrame || viewMode === 'layers') return
    let timer: ReturnType<typeof setTimeout> | undefined
    const write = () => {
      clearTimeout(timer)
      timer = setTimeout(() => {
        const url = new URL(window.location.href)
        url.searchParams.set('look', encodeLook(getDitherState()))
        url.searchParams.set('view', viewMode)
        // These are inside the look now; a stale one would win on reload.
        for (const k of ['scene', 'copy', 'state']) url.searchParams.delete(k)
        if (url.href !== window.location.href) window.history.replaceState(window.history.state, '', url)
      }, 400)
    }
    write()
    const unsubscribe = subscribeDitherStore(write)
    return () => {
      unsubscribe()
      clearTimeout(timer)
    }
  }, [viewMode])
  useEffect(() => {
    document.title = `Hero Lab — ${activeHero.name}`
  }, [])
  // Default Top start to the measured header height so the first row of shapes
  // begins whole below the filled nav — the panel slider can still override it.
  useEffect(() => {
    const header = document.querySelector('header')
    if (!header) return
    const apply = () => {
      const h = Math.round(header.getBoundingClientRect().height)
      if (h > 0) setEdgeConfig({ topInset: h + 4 })
    }
    apply()
    const ro = new ResizeObserver(apply)
    ro.observe(header)
    return () => ro.disconnect()
  }, [])
  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.shiftKey && (e.key === 'E' || e.key === 'e')) {
        e.preventDefault()
        togglePanel((open) => !open)
      }
      // On phones the panel covers the page like a sheet, so Escape closes it.
      if (e.key === 'Escape' && !e.defaultPrevented && window.matchMedia('(max-width: 639px)').matches) togglePanel(false)
    }
    window.addEventListener('keydown', onKey)
    return () => window.removeEventListener('keydown', onKey)
  }, [])

  const themedVars = {
    '--font-display': fontPair.headline,
    '--font-sans': fontPair.body,
    '--font-display-stretch': fontPair.headlineStretch ?? 'normal',
    '--font-display-hl-style': fontPair.highlightStyle,
    '--font-display-hl-weight': fontPair.highlightWeight,
    fontStretch: fontPair.headlineStretch ?? 'normal',
  } as React.CSSProperties

  // Breakpoint-preview iframe: bare hero only — no panel, no switcher, no
  // toggles. The store mirrors the main window via initDitherSync above.
  if (isPreviewFrame) {
    return (
      <div data-palette="glass" className="min-h-svh" style={themedVars}>
        <LabHeader headerBg={heroState.headerBg} rightOffset={0} button={heroState.button} />
        <ActiveHero />
      </div>
    )
  }

  // The Design toggle sits in each view's own toolbar, only where the panel
  // edits that view. Layers has none: its stack is the control surface.
  const designToggle = <DesignToggle open={panelOpen} onToggle={() => togglePanel((o) => !o)} />
  // Below `sm` the panel covers the page: keep keyboard and screen-reader
  // focus out of what is behind it.
  const behindPanel = isNarrow && showPanel

  return (
    <>
      <main inert={behindPanel}>
      {viewMode === 'templates' ? (
        <div style={{ marginRight: panelOffset }}>
          <TemplateGallery actions={designToggle} />
        </div>
      ) : viewMode === 'layers' ? (
        <div style={{ marginRight: panelOffset }}>
          <Suspense fallback={<div className="h-dvh bg-lab-canvas" />}><LayerExplorer onHome={() => setViewMode('templates')} /></Suspense>
        </div>
      ) : viewMode === 'breakpoints' ? (
        <div style={{ marginRight: panelOffset }}>
          <PreviewCanvas onHome={() => setViewMode('templates')} actions={designToggle} />
        </div>
      ) : (
        <div
          data-palette="glass"
          className="min-h-svh"
          style={{ ...themedVars, marginRight: panelOffset }}
        >
          <LabHeader headerBg={heroState.headerBg} rightOffset={panelOffset} button={heroState.button} />
          <ActiveHero />
          {/* Live view only — the artboard/breakpoint views are about the hero
              in isolation, and preview iframes render the bare hero. */}
          <SiteFooter />
        </div>
      )}
      </main>

      {/* Live has no lab toolbar, so a closed panel leaves an edge tab. */}
      {viewMode === 'live' && !panelOpen && <DesignToggle variant="edge" open={false} onToggle={() => togglePanel(true)} />}

      {/* Sized fallback: the panel column paints at once instead of an empty
          320px gap while its chunk loads. */}
      {showPanel && <Suspense fallback={<aside aria-label="Design Panel" aria-busy="true" className="fixed top-0 right-0 bottom-0 z-[1000] w-full sm:w-80 border-l bg-lab-panel border-lab-border" />}><DesignPanel onClose={() => togglePanel(false)} focusOnMount={panelToggled.current} /></Suspense>}

      <HeroSwitcher bottom={chromeBottom} />

      <PerfStrip
        rightOffset={panelOffset}
        inIframeView={viewMode === 'breakpoints' || viewMode === 'templates'}
      />

      {/* View toggle — centred in the content area, beside the Design Panel.
          `right: panelOffset` keeps it on the centre of the section being
          edited, so it moves by half the panel width when the panel opens or
          closes. Below `sm` the panel overlays, so there it centres on the
          viewport. In Recipe (Layers) the panel is hidden, and from xl the bar
          centres on the hero beside the steps column instead. */}
      <div style={{ bottom: chromeBottom, right: viewMode === 'layers' && isXl ? RECIPE_COL : panelOffset }} className="fixed left-0 z-[1002] flex justify-center pointer-events-none px-2">
        <div className="pointer-events-auto flex items-center rounded-full border bg-lab-surface border-lab-border shadow-lab-float max-w-full overflow-x-auto">
          <Segmented shape="pill" label="View" options={VIEW_OPTIONS} value={viewMode} onChange={setViewMode} />
        </div>
      </div>
    </>
  )
}
