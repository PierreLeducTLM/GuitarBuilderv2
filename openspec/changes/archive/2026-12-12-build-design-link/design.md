# Design

## Context

This is step 8, the last step of the designer roadmap (`openspec/changes/archive/2026-12-12-guitar-design-core/design.md`): "A build points to a design; the wood calculator and simulator read from it".

What exists:
- **Builds** (`guitar-builds`): their own table, a page with Steps, Map and Overview views, and owner-only writes with column grants.
- **Designs** (`guitar-design`): readable by their owner and administrators.
- **The wood calculator** (`wood-panel-properties`): it computes a recommended thickness for a target plate whose size the user types (500 × 380 mm by default).
- **The simulator** (`guitar-simulator`): specified, but its page is still a placeholder.

The owner is not available for this change, so the decisions that would normally be theirs are listed under "Decided without the owner".

## Goals / Non-Goals

**Goals:**
- A build records which design it is built from, checked by the server.
- The numbers a build needs from its design are one click away: the design itself, the wood calculator with the right plate, and the simulator's body figures.

**Non-Goals:**
- Building the simulator page.
- Several designs per build, or one design per build enforced (a design can serve several builds).
- Copying design values into the build: the build reads the design as it is now.

## Decisions

### 1. A nullable foreign key on builds

`builds.design_id uuid references guitar_designs on delete set null`:
- **Ownership.** A trigger, `builds_check_design`, refuses a design that is missing or belongs to someone other than the build's owner (error 23514). It is like `guitar_designs_check_woods`: a policy would not cover the service role, and a check constraint cannot read another table.
- **Writes.** The owner updates the column through a new column grant. The existing update policy already limits writes to the owner, so an administrator cannot change it.
- **Deletion.** Deleting the design empties the link. That moves the build's updated-at, which is right: the build changed.

### 2. The Design section reads the design live

The build's layout loads the linked design with `getDesign` under the reader's own access, so an administrator sees the design too.

The section shows:
- the name (a link to the designer);
- the type and body shape;
- the scale length, body length and lower bout width;
- the air volume and sound hole area.

"Choose design" opens a dialog with the owner's designs, most recently changed first.

### 3. Body acoustics

`bodyAcoustics(design)` returns:
- the **air volume** in litres: the outline area times the mean of the two depths, which is exact for a body whose depth changes linearly from neck to tail along the centreline, and close otherwise;
- the **sound hole area** in cm²: π(d/2)².

They are the simulator's V and A_h, with the same units. The simulator's top, back and sides areas are effective piston areas, not the geometric areas, so they are not derived. The Orchestra defaults give about 14.2 L, near the simulator's default of 15 L.

### 4. The wood calculator's `design` parameter

`/wood-properties?design=<id>` reads the design on the server under the user's access. If it is readable:
- the calculator starts with Plate Length = body length and Plate Width = lower bout width, the bounding rectangle of the top;
- a note says "Plate size from the design "<name>": <a> × <b> mm.".

An unknown or unreadable id is ignored. "Reset to Defaults" and loading a saved panel remove the note.

## Decided without the owner

- **The figures shown** in the Design section, and that the simulator's V and A_h appear there until the simulator exists.
- **The type mismatch is a note**, not a block. A classical design on a steel-string build reads "This design is classical; the build is steel-string."
- **Plate size:** body length × lower bout width.
- **The air volume formula:** outline area × mean depth.
- **A design can serve several builds.**

## Risks / Trade-offs

- **[A design edited after the build started]** The build shows the current design. → That is the purpose of a live link. A luthier who wants a frozen design duplicates it first.
- **[The air volume ignores the top and back arching]** The volume of a domed top and back is a few percent larger. → It is labelled as an estimate.
