# Share link: a URL that reopens the exact look

**Date:** 2026-11-25
**Status:** built 2026-11-25 (smoke 31/31). Approved with: auto-write on every change; old links keep the old look
**Asked by:** a reader on X: can a shared link keep the layout, palette and copy
after Shuffle, so a reviewer sees the same 390px wrap?

## What exists today (checked in code)

| Piece | Where | What it does |
|---|---|---|
| URL reader | `src/heroes/dither/urlParams.ts` `applyDitherUrlParams` | Reads `scene`, `copy`, `theme`, `state`, `guides`, `baselines`, `boxes` before React mounts. Nothing for palette, type pair, composition, shapes, grid or hover. |
| URL writer | none found (`grep -rn "replaceState\|pushState" src` → no hits) | The address bar never changes when the look changes. |
| Export | `DitherPanelActions.copyConfig` in `DitherPanel.tsx` | **Copy** puts the full look on the clipboard as JSON (`_ditherConfig: 3`). |
| Import | `applyDitherConfig(cfg)` in `ditherStore.ts` | Applies a `DitherConfigSnapshot` and fills missing keys from defaults. Shuffle's authored looks already use it. |
| Shuffle | `DitherPanelActions.shuffle` | `Math.random` picks ~15 fields. No seed. |
| View mode | `localStorage['hero-lab-view-mode']` in `HeroLab.tsx` | Breakpoints view is not in the URL, so a link opens in the reader's last view. |
| 390px frame | `DEVICES` in `PreviewCanvas.tsx` | Mobile artboard is 390×844. |

So the export and the import are both there. The missing part is only the
bridge between them and the address bar.

## Constraints

- The link must reproduce the look, not the random draw. Shuffle code will
  change; a seed would then give a different look.
- The URL is a trust boundary: a bad or hand-edited value must not crash the
  page or set unknown keys.
- Preview iframes (`?preview=1`) must never write the URL.
- The 390px wrap depends on copy, type pair, fonts and composition. All of
  these are in `DitherConfigSnapshot`.

## Options

| | How | Good | Bad |
|---|---|---|---|
| A. Full snapshot in the URL | `?look=<base64url(JSON snapshot)>` | Reuses Copy + `applyDitherConfig` as they are. Survives template edits. | Long link (may be a few KB; not measured). |
| B. Delta from the template | `?look=` holds only the keys that differ from `activeTemplate` | Short link. | Breaks when someone edits a template later. More code. |
| C. Readable params | `?palette=aurora&layout=centered&…` per field | Human-readable. | ~40 fields; every new control needs a new param. |

## Chosen direction: A, with a Share action

1. **Encode** — one helper `encodeLook(snapshot)` → base64url of the same
   JSON that Copy writes. No compression first (YAGNI); add
   `CompressionStream` only if a link is too long for X or Slack.
2. **Decode** — in `applyDitherUrlParams`: if `look` is present, decode in
   `try/catch`, check `_ditherConfig === 3`, keep only `DitherConfigSnapshot`
   keys, then `applyDitherConfig`. Bad value → ignore it and log one warning.
   `look` goes before `theme`, `guides` and `state`, so those can still
   override it.
3. **Write** — after any store change in the main window, debounce 400 ms,
   then `history.replaceState` with the new `look`. `replaceState`, not
   `pushState`, so Back does not walk through every slider tick.
4. **View** — add `view=breakpoints|live|templates|layers`. The URL wins over
   localStorage. A Share link from Breakpoints opens Breakpoints, so the
   390px frame is on screen.
5. **Share button** — next to Copy in the panel header: copies the current
   URL, label flips to "Link copied". Copy keeps copying JSON.

## Check

Add to `scripts/smoke.mjs`: Shuffle 5 times, read `location.href`, open it
in a new page, then compare (a) the snapshot JSON and (b) the line count of
the headline in the 390px frame. Both must match.

## Non-goals

- No short-link server or database.
- No seed-based Shuffle.
- No sharing of guides or the Layers recipe step.

## Open (answered at approval)

1. Auto-write the URL on every change (step 3), or only on Share? Recommend:
   auto-write, because the request is "just copy the link".
2. If a template changes later, an old link keeps the old look (option A).
   Is that right, or should it follow the template?

## Grill round 1 (2026-11-25, recommended answers accepted)

Facts checked before the round:
- Link size: the default look is 1,623 chars of JSON, **2,164 chars** as
  base64url, about 1,010 with `deflate-raw` (measured in the browser on :5174).
  X counts every URL as 23 chars. Slack and browsers accept far more.
- `terminalTheme` has no panel control; only `?theme=` sets it.
  `applyDitherConfig` resets it to null.
- `?preset=` already means a **content preset** (`getContentPreset`), so the
  new param cannot be called `preset` or `config`.
- Recipe (`LayerExplorer.explore`) strips the store to the bare scene while
  it is open, then restores it on exit.
- `HeroLab`'s first layout effect applies the first template when
  `activeTemplate` is null.

| # | Question | Decision |
|---|---|---|
| Q1 | Name | Glossary term **Look** (every Design Panel setting at one moment) and **Share link**. URL param `look`. |
| Q2 | Compression? | No. 2,164 chars is fine. Revisit only if a link fails somewhere real. |
| Q3 | Recipe view | The writer pauses while Recipe is open. Recipe's stripped steps must never land in the URL. On exit the restored look is written again. |
| Q4 | Old params | `look` is applied first; `theme`, `guides`, `baselines`, `boxes` still override it. When the writer writes `look` it **deletes** `scene`, `copy`, `state` (they are inside the look, and a stale one would win on reload). It keeps `hero`, `preset`, `theme` and the guide params. |
| Q5 | First-load overwrite | When a look came from the URL, `HeroLab` skips the "apply the first template" step, even if the look's `activeTemplate` is null. |
| Q6 | What is written | Only the look keys in `DitherConfigSnapshot`, plus `view`. Write only when the encoded string changes, so the header-inset measure, guide toggles and the 1.5 s sync heartbeat never touch history. `animation.playing` stays in: a look shared paused opens paused. |
| Q7 | Validation | Decode in `try/catch`; require `_ditherConfig === 3`; keep only snapshot keys; drop an unknown `palette`, `typePair`, `copyVariant`, `activeScene` or `composition.mode` (the default fills it). A bad link logs one warning and opens the normal page. |
| Q8 | Version | Accept version 3 only. A later shape change bumps the number and adds a migration then, not now. |
| Q9 | View | `view=live|breakpoints|templates|layers`. On load the URL wins over localStorage. The writer adds `view` with the look. |
| Q10 | Test of the 390px wrap | Smoke: Shuffle 5 times, open `location.href` in a new page at 390×844 in Live, wait for `document.fonts.ready`, compare the look JSON and the headline line count. |

### Updated steps

1. `src/heroes/dither/shareLook.ts`: `encodeLook(state)` and `decodeLook(str)`
   (base64url of the Copy JSON; decode validates as in Q7). Copy reuses the
   same key list so the two never drift.
2. `applyDitherUrlParams`: `look` first, then the existing params; return
   whether a look was applied (Q5).
3. `HeroLab`: read `view` (Q9); subscribe to the store in the main window
   only, debounce 400 ms, skip while Recipe is open (Q3), `replaceState`
   when the string changed (Q6), clean old params (Q4).
4. Panel header: **Share** button beside Copy; copies `location.href`;
   label flips to "Link copied" / "Failed".
5. Smoke test as in Q10.
