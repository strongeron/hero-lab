import {
  copyVariantIds,
  palettes,
  sceneTemplates,
  typePairs,
  type DitherConfigSnapshot,
  type DitherState,
} from './ditherStore'

/** Bump when DitherConfigSnapshot changes shape; Copy and share links carry it. */
export const LOOK_VERSION = 3

/** The keys of a look, in the order Copy writes them. Copy and the share link
 *  both use this list, so the two cannot drift. */
export const LOOK_KEYS = [
  'activeTemplate', 'initialState', 'activeScene', 'palette', 'typePair', 'composition', 'copyVariant',
  'shader', 'edge', 'hover', 'pixelGrid', 'animation', 'layout', 'button',
] as const satisfies readonly (keyof DitherConfigSnapshot)[]

/** The look as Copy puts it on the clipboard: `{ _ditherConfig, ...look }`. */
export function lookJson(state: DitherState): Record<string, unknown> {
  const out: Record<string, unknown> = { _ditherConfig: LOOK_VERSION }
  for (const k of LOOK_KEYS) out[k] = state[k]
  return out
}

/** base64url of the Copy JSON (UTF-8 safe). ponytail: no compression; a look
 *  is about 2.2 KB. If a link breaks somewhere real, add CompressionStream. */
export function encodeLook(state: DitherState): string {
  const bytes = new TextEncoder().encode(JSON.stringify(lookJson(state)))
  let bin = ''
  for (const b of bytes) bin += String.fromCharCode(b)
  return btoa(bin).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
}

/** Drops every number that is not finite (NaN, Infinity, 1e999), at any depth,
 *  so the default fills it. Range clamps live in the renderers. */
function dropNonFinite(v: unknown): void {
  if (!v || typeof v !== 'object') return
  for (const [k, x] of Object.entries(v)) {
    if (typeof x === 'number' && !Number.isFinite(x)) delete (v as Record<string, unknown>)[k]
    else dropNonFinite(x)
  }
}

const has = (obj: object, key: unknown) => typeof key === 'string' && Object.prototype.hasOwnProperty.call(obj, key)

/** A look from a share link, or null if the string is not a valid one. The URL
 *  is a trust boundary: unknown keys are dropped, and an unknown id is dropped
 *  so the default fills it (applyDitherConfig merges onto defaults). */
export function decodeLook(str: string): DitherConfigSnapshot | null {
  try {
    const bin = atob(str.replace(/-/g, '+').replace(/_/g, '/'))
    const raw = JSON.parse(new TextDecoder().decode(Uint8Array.from(bin, (c) => c.charCodeAt(0))))
    if (!raw || typeof raw !== 'object' || raw._ditherConfig !== LOOK_VERSION) return null
    const look: Record<string, unknown> = {}
    for (const k of LOOK_KEYS) if (k in raw) look[k] = raw[k]
    if (!has(palettes, look.palette)) delete look.palette
    if (look.typePair !== null && !has(typePairs, look.typePair)) delete look.typePair
    if (!(copyVariantIds as readonly unknown[]).includes(look.copyVariant)) delete look.copyVariant
    if (look.activeScene !== null && !has(sceneTemplates, look.activeScene)) delete look.activeScene
    if (look.initialState !== 'problem' && look.initialState !== 'fix') delete look.initialState
    for (const k of ['composition', 'shader', 'edge', 'hover', 'pixelGrid', 'animation', 'layout', 'button'] as const) {
      if (k in look && (typeof look[k] !== 'object' || look[k] === null)) delete look[k]
    }
    const mode = (look.composition as { mode?: unknown } | undefined)?.mode
    if (look.composition && mode !== 'split' && mode !== 'centered') delete look.composition
    const layers = (look.shader as { alphaLayers?: unknown } | undefined)?.alphaLayers
    if (look.shader && layers !== undefined && !Array.isArray(layers)) delete look.shader
    const reveal = (look.hover as { hoverLayers?: unknown } | undefined)?.hoverLayers
    if (look.hover && reveal !== undefined && !Array.isArray(reveal)) delete look.hover
    dropNonFinite(look)
    return look as unknown as DitherConfigSnapshot
  } catch {
    return null
  }
}
