# Recipe steps in build order, named after Design Panel groups

**Date:** 2026-11-24
**Scope:** `src/lab/LayerExplorer.tsx`, `src/lab/layerSketch.ts`, the Grid group in
`src/heroes/dither/DitherPanel.tsx`, `GLOSSARY.md`, `scripts/smoke.mjs`.
Follows `2026-11-22-layers-previews.md`.

## Problem

The Recipe view should build each basic template (Full Bleed, Problem, Fine
Grain) step by step, so the last step is the template. A review on 2026-11-24 found:

- Step 0 "Scene motion" already carried the shapes and the palette, so the
  first thumbnail looked nearly final.
- Palette and Shape had no step. Snapped colour was its own step, but it is
  hardly visible under Point sizes.
- Problem opens in Centered, but Recipe treated Centered as a step only when
  the Design Panel applied it. The last step was Split, not Problem.
- The Start from tiles drew Signal colours for Aurora templates.
- The Recipe used settings (Snapped, Points) that the Design Panel could not set.

## Decisions (grill round 1, recommended answers accepted)

| # | Question | Decision |
|---|---|---|
| Q1 | Panel order or build order? | Build order. Each step names the Design Panel group that holds its setting. |
| Q2 | Tile display | The panel's Grid group gets **Display**: Free / Snapped / Points. Snapped colour joins the Tile grid step. |
| Q3 | Shape | Its own step, after Scene motion. |
| Q4 | Speed | Not a step. One Speed control in the Recipe toolbar for every step. |
| Q5 | Clearance | One glossary entry: the clear space round each text line (or the block), plus a rim that thins out. |
| Q6 | Copy, Type pair, Button, CTA | Thumbnails keep the copy as bars. Real type shows only on the big hero. No step: the store has no way to hide the copy. |
| Q7 | Where | Spec here; GLOSSARY updated in the same change. |

## Steps

```
0 Scene motion   back colour + motion · one shape · grey ink · no grid · default edge · Split
1 Shape          the template's layer shapes            (Panel: Shape)
2 Palette        the template's rest + hover colours    (Panel: Palette)
2b Grain         dot size, no tile grid (from Coarse)   (Panel: Grid · Grain)
3 Tile grid      tile size, gap, radius, snapped colour (Panel: Grid)
4 Point sizes    dots grow and shrink, size contrast    (Panel: Grid · Display)
5 Clearance      field fills the hero, clears the copy  (Panel: Clearance)
6 Layout         Centered                               (Panel: Layout)
7 Hover · warp   warp mode, feel, size                  (Panel: Hover · warp)
```

A step shows only when the template uses it:

| Template | Steps after Scene motion |
|---|---|
| Full Bleed | Palette · Tile grid · Point sizes · Clearance · Hover · warp (Shape: the GPU field ignores layer shapes; the panel hides Shape too) |
| Problem | Shape · Palette · Tile grid · Layout · Hover · warp |
| Fine Grain | Shape · Palette · Grain · Hover · warp |

Layout is a step when the template opens in Centered (Problem) or when the
Design Panel applied Centered before Recipe opened.

**Bare state.** One shape is `simplex` on every layer. Grey ink is Mono's resting
trio. The back colour stays the template's own, so the canvas does not jump at
the Palette step.

## Non-goals

- No Copy, Type pair, Button or At rest steps (Q6).
- The Shape step changes shapes only. Shape size (`shader.scale`) stays the
  template's own from step 0, because a scene pick can also write it.
- No change to what Design Panel picks survive a visit to Recipe.

## Open

1. Warp mode: the mode from the Design Panel is still carried into Recipe
   (`warpModeRef`). Should the template's own warp mode win?
2. ~~Fine Grain has three steps after Scene motion.~~ Answered 2026-11-25
   (grill, recommended answers accepted): a **Grain** step for a template
   without a tile grid whose dot size is not the default. Before it the dots
   are Coarse (16px, the default); the step brings the template's size.
   The panel's "Tile size" control is renamed **Grain**, and its dot stops
   without a grid are now Fine 6 · Medium 10 · Coarse 16 · Chunky 24, so
   Fine Grain sits at Fine and the bare step is a size the panel can set.

## Round 2 (2026-11-25, recommended answers accepted)

Asked: the first step should define *what* the scene is (shape, size), not how
it moves, and every step should show the options it has.

| # | Question | Decision |
|---|---|---|
| R1 | Order | Form, then material, then behaviour: Shape → Grain / Tile grid → Palette → Motion → Point sizes → Clearance → Layout → Hover · warp. Replaces Q1's "step 0 = Scene motion". |
| R2 | Motion before the Motion step | ~~Classic~~ Revised 2026-11-26: **still**. Shape, Grain and Palette add form and material; movement there answered no question and read as noise. The live hero is paused and those thumbnails are still frames; the Motion step starts the template's motion, and only thumbnails whose stack includes Motion move. |
| R3 | Picks on every step | Each step shows its Design Panel picks inline. A pick turns the stack on up to that step and changes the live hero; **Template** puts the template's value back. Thumbnails follow the picks of the steps that are on. Adding or removing a step keeps the picks below it. |
| R3b | Off steps | A step that is off shows no selected pick; its picks still work (a pick turns the stack on up to that step). Step 0 is a row: a click goes back to the bare scene. |
| R4 | Shape step | Layer pick + shape pick (the panel's 7 shapes) + Shape size. |
| R5 | Full Bleed | Starts at Tile grid; Shape stays "not used by this template". |

### Steps now

```
0 Bare scene     back colour · one shape · grey ink · default dots · still · Split · no hover
1 Shape          layer shapes + Shape size              (Panel: Shape)
2 Grain          dot size, no tile grid                 (Panel: Grid · Grain)
2 Tile grid      Grain + Gap, snapped colour            (Panel: Grid)
3 Palette        6 palettes                             (Panel: Palette)
4 Motion         scene picks                            (Panel: Speed; scenes are Recipe only)
5 Point sizes    Size contrast                          (Panel: Grid · Display)
6 Clearance      Clearance + Rim                        (Panel: Clearance)
7 Layout         Centered                               (Panel: Layout)
8 Hover · warp   mode, feel, size                       (Panel: Hover · warp)
```

| Template | Steps |
|---|---|
| Full Bleed | Tile grid · Palette · Motion · Point sizes · Clearance · Hover · warp |
| Problem | Shape · Tile grid · Palette · Motion · Layout · Hover · warp |
| Fine Grain | Shape · Grain · Palette · Motion · Hover · warp |

Checked 2026-11-25: for all three, the last step equals a fresh
`?preview=1&template=` load (0 differing fields).

Decided 2026-11-25: the Motion step's scene picks stay **Recipe-only**. The
Design Panel keeps Speed as its only motion control.

## Round 3 (2026-11-26): Paper options

The Recipe explains how a template is built from what Hero Lab already has.
It adds no new settings: Paper's options with no Design Panel control (dither
type, rotation, layer opacity, spread, colour cycle, offset) stay out. The
Points path (`TileFieldRenderer`) draws Full Bleed without Paper.

Open: make Points the only renderer and remove Paper (needs its own spec).

## Round 4 (2026-11-26): readable shape, layout, type and guides

All from existing Design Panel setters; no new settings.

- **Shape step, Grain pick** (gridded templates, before Tile grid): the bare
  dots are tile size (24px) and hide the shape; Grain without a grid sets the
  dot size (Fine 6 · Medium 10 · Coarse 16 · Chunky 24). Shape's on/off and
  "Template" put back shapes, Shape size and the dot size; the Tile grid step
  puts the template's size back.
- **Layout step on every template**: Split / Centered picks. The step is the
  template's layout (or Centered if applied in the Design Panel); off = Split.
- **Type & guides** section under the steps (not a build step): Type pair
  specimens and the Layout / Baselines / Boxes guide toggles, to check
  alignment at any step.
- Shape placement (moving the shape) has no Design Panel control, so it stays
  out; Shape size is the existing control.

## Round 5 (2026-11-26): the layer overlay

The Shape step shows how the 3 screen-blended layers build the field. Each
layer tile gets **Shown/Hidden** (opacity 0 or the template's own; the last
shown layer cannot be hidden) and **Solo** (only this layer; Solo again shows
all). The live hero follows. A hidden layer stays hidden in later steps; the
step's on/off and "Template" bring every layer back. A layer at opacity 0
gets no WebGL context, so hiding is cheap. Paper templates only (Problem,
Fine Grain); the Design Panel's Shape group is unchanged.

## Round 6 (2026-11-26): centred shapes before Motion

Object shapes (ripple, swirl, wave, sphere) are anchored to the hero's
centre, and the template drift (offset wrapped to ±2 hero widths) pushed that
centre off the hero, so the hero showed arcs while the Shape tiles showed the
whole shape. Before the Motion step the hero now ignores the drift's offset,
angle, scale and wave origin (`DitherState.centredShapes`, Recipe only). The
Motion step brings the template's drift back; leaving Recipe clears the flag.
Size tip: Paper's scale shrinks pattern shapes (simplex, warp, dots); object
shapes stay hero-sized (stops 0.02×–1× on Shape size).

