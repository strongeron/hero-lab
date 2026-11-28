# Hero Lab

A lab for building and art-directing landing-page heroes. The first hero, Dither, is a dot-field scene with a Problem ⇄ Fix reveal under the cursor.

## Scene

**Hero**:
One full-bleed landing-page section: a background scene with a copy block on top.

**Scene template**:
A named, authored set of motion and look values for the background (for example Full Bleed or Classic).
_Avoid_: preset, scene preset

**Hero template**:
A named combination of copy, composition, scene template and initial state shown in the Canvas view.

**Recipe**:
One hero template taken apart into steps in build order. Step 0 is the bare scene; each step adds one setting; the last step is the template.
_Avoid_: layers (for the view), stack

**Look**:
Every Design Panel setting of one hero at one moment: template, palette, shapes, grid, copy, type pair, composition, hover, button. What Copy puts on the clipboard and what a share link carries. Guides and the measured header inset are not part of it.
_Avoid_: config, preset (a content preset is something else), state (the Problem/Fix state is something else)

**Share link**:
A Hero Lab URL that carries one look and the view, so anyone who opens it sees the same hero.
_Avoid_: permalink, deep link

**Composition**:
Where the copy sits: Split (headline left, response and CTA right, at the bottom) or Centered (headline, sub and CTA in the middle, the background flows round each text line). A layout option on top of any hero template. The Design Panel calls it Layout.
_Avoid_: layout (in prose; `DitherLayoutConfig` is the Split column grid)

**Clearance**:
The clear space the background keeps round each text line (or round the whole block) when it fills the hero, so text never sits on a shape. A rim of tile rows round it thins out.
_Avoid_: halo (the old Centered box round the whole copy block, removed 2026-11-22), exclusion, text clear

**Layer**:
One colour in the background, with its own shape and opacity. Layers combine by screen blending.
_Avoid_: colour layer, alpha layer (as a separate concept)

**Tile grid**:
The fixed lattice of rounded squares that the background is cut into. Its size is the pitch.
_Avoid_: pixel grid (in prose), cell grid

**Grain**:
How fine the background is: the tile pitch with a tile grid, the dot size without one. Four stops, Fine to Chunky. The Fine Grain template sits at Fine.
_Avoid_: tile size, cell size, dot size (in prose)

**Tile display**:
How each tile shows the scene: as free colour, as snapped colour (one flat colour per tile), or as point sizes (dots that grow and shrink). The Design Panel calls it Display.
_Avoid_: tile mode, renderer

**Edge**:
How the background ends where the copy block starts (fade, sharp, overlap, ripple, dissolve, full).

## States and hover

**Problem state** / **Fix state**:
The two states of a hero's background. One is shown at rest (the initial state); the other appears under the cursor.

**Initial state**:
The state a hero shows at rest.

**Reveal**:
The hover effect that shows the other state's layers inside the cursor area.

**Recolor**:
The hover effect that keeps the resting pattern and changes only its colour inside the cursor area.

**Warp**:
The hover effect that rotates, rounds and resizes whole tiles inside the cursor area; it can also reveal or recolor them.

**Warp mode**:
What drives the warp: **Hover** (the pointer), **Roam** or **Both**.

**Roam**:
The warp mode in which one warp blob drifts across the visible field by itself, on a path that does not repeat, with a breathing radius and a morphing shape. It follows Pause and Speed and holds still under reduced motion. In **Both**, the pointer takes the blob while it is over the hero; on leave the blob eases back to its path.

**Overlay**:
The hover effect that lays a flat colour over the cursor area.
