# Design

## Context

This is step 4 of the designer roadmap (`openspec/changes/archive/2026-12-12-guitar-design-core/design.md`): "Woods on the model: inventory parts applied to the 3D model, with fit checks".

What exists:
- **Step 3 (`parts-inventory`):** a part has a category; seven of them are wood categories that match parts of a guitar. A wood part also has a species, length, width and thickness in mm (each optional), and 1 or 2 pieces. Parts are private to their owner, administrators included.
- **Step 2 (`guitar-3d-view`):** the 3D model of a steel-string design in one default finish. That finish is drawn by procedural canvas textures from the `finish` tokens in `@gb/ui`. Its look was approved by the owner, and the capture script (`pnpm --filter @gb/web look`) reproduces the references.
- **The designer (`guitar-design`):** it holds its inputs as strings and saves everything with "Save" in one update of `public.guitar_designs`. "Duplicate" copies the stored row. Administrators read any design, read-only.

The owner said on 2026-12-12 that AI is not used at first and that there are no stock quantities or prices. The owner is not available for this change, so the decisions that would normally be theirs are listed under "Decided without the owner".

## Goals / Non-Goals

**Goals:**
- Choose an inventory part for each of the seven wood parts of a design, saved with the design.
- Show the chosen species on the 3D model without changing the approved default look.
- Tell the luthier whether each chosen part is big enough for the design, with exact numbers.
- Enforce on the server that a design only uses its owner's parts, each in the right category.

**Non-Goals:**
- Hardware parts on the model (tuners, nut, saddle, pins, pickguard, rosette, strings).
- A part's photos as a texture.
- Stock, reservations, or warning that one part is used by two designs.
- Wood choice for classical designs' 3D model, which does not exist yet. Their Woods section and fit checks still work.

## Decisions

### 1. Seven slots, named after the wood categories

The slots are the wood categories of `parts-inventory`, in its order: top, back, sides, neck, fretboard, bridge, binding.
- `@gb/geometry` exports `WOOD_SLOTS` with these codes.
- A unit test checks that the app's `WOOD_CATEGORIES` lists the same codes.

One code for both means no mapping table to keep in step.

### 2. Seven columns on `guitar_designs`, not a join table

Each slot gets its own column, `top_part_id` … `binding_part_id`: a nullable uuid that references `public.parts` with `on delete set null`.
- **Atomic save.** "Save" stays one update of one row, so the values and the woods cannot be half-saved.
- **Duplicate** copies the columns with the rest of the row.
- **Alternative considered:** a `design_woods (design_id, slot, part_id)` table. It is more general, but it needs several writes per save, or a function. With a fixed set of seven slots, columns are simpler.

### 3. A trigger checks ownership and category

A `before insert or update` trigger on `guitar_designs` (`check_design_woods`, `security definer` so it can read `parts`) refuses a part that does not exist, does not belong to the design's owner, or is not in the slot's category. It raises the SQLSTATE `23514`, which the app treats as any refused save.
- Why a trigger: a check constraint cannot read another table. A policy would only run for the client, and would not stop a service-role write that mixes up owners.
- An `after update of category` trigger on `parts` (`clear_moved_part`) sets that part's slot columns back to null in every design whose slot no longer matches. `on delete set null` handles deleted parts.
- Neither trigger widens access. Clients can only write rows they could already write, and only parts they own pass the check.

The new columns are added to the column grants for insert and update.

### 4. Administrators

An administrator who reads another user's design cannot read that user's parts, which stay private (step 3). The designer therefore does not show the Woods section in read-only mode, and the 3D model shows the default finish there. The part ids in the row reveal nothing.

### 5. The sizes a design needs

`@gb/geometry` gains `woodRequirements(design)`. For each slot it gives the finished size the part must at least have, in mm. It uses the design and the fixed construction of the model (`MODEL`), plus three new constants:
- top thickness 2.5 mm;
- back thickness 2.5 mm;
- side thickness 2.0 mm.

| Slot | Length | Width | Thickness |
|---|---|---|---|
| Top, Back | body length | lower bout width | 2.5 |
| Sides | side length (one side of the outline) | depth at the tail | 2.0 |
| Neck | headstock length + nut to the body's neck end | the larger of the headstock width and the fretboard width at the body | neck at the body − fretboard thickness (24 − 6 = 18) |
| Fretboard | nut to the fretboard's end | fretboard width at its end | 6 |
| Bridge | bridge width (across) | bridge depth | bridge height 8.5 |
| Binding | side length | not checked | binding width 2.2 |

How pieces change the need:
- **Top, back and neck:** two pieces are glued side by side, so each needs half the width.
- **Sides:** two pieces are the two sides, so each needs the side length; a one-piece sides board needs twice the side length.
- **Fretboard, bridge and binding:** the number of pieces does not change the need.

A one-piece neck blank must be long enough for the headstock as well. The neck's thickness is the shaft at the body: the heel is stacked and the headstock is scarfed, as most builders do. Both are recorded as decisions.

### 6. The fit check

`checkFit(need, part)` compares each dimension exactly:
- a dimension that is not set is reported as not measured;
- a smaller one is reported as too short, too narrow or too thin;
- "Fits" only when every checked dimension is set and big enough.

The UI shows the need and the result for each chosen part. The values are rounded half away from zero to 0.1 mm for display only, so "needs 749.1 mm" and "749.1 mm" can still be too short by 0.01 mm. The message then shows two decimals, so the user sees why.

### 7. Species on the 3D model

- **Tokens.** The `finish` tokens gain `cedar`, `maple`, `koa` and `walnut` wood finishes, each a base gradient and grain colours, like the existing four. The colours are hex values in `@gb/ui` only.
- **Mapping.** `apps/web/src/lib/designs/model3d/woods.ts` maps a species to a wood finish. "Other wood" maps to none, which keeps the default.
- **Meshes per slot:**
  - top → top;
  - back → back;
  - sides → sides;
  - neck → neck, heel cap and headstock (the headstock face veneer stays rosewood);
  - fretboard → fretboard;
  - bridge → bridge (the pins stay ebony);
  - binding → top, back and side bindings (the rosette ring stays ivoroid).
- **Default look unchanged.** A slot whose chosen species is its default wood keeps the default material: spruce on the top, rosewood on the back and sides, mahogany on the neck, ebony on the fretboard and bridge. The same holds for a top or back in two pieces, because the defaults are bookmatched. So the approved look cannot change unless a different wood is chosen.
- **Generated textures.** Any other choice draws a texture with the existing generic `grain` drawer and the species' tokens:
  - bookmatched for a two-piece top or back, with the centre strip on a two-piece back;
  - grain running around the body for the sides;
  - for a wooden binding, a plain gloss material in the species' lighter base colour.
- **Caching.** Materials are created on first use and cached per (slot, species, pieces) in the viewer's finish, so a rebuild does not redraw canvases.
- **Viewer API.** The stage gains `setWoods(choices)`, which reassigns materials without rebuilding the geometry.

### 8. The designer

- **Loading.** The designer page loads the owner's wood parts (id, name, category, species, dimensions, pieces) with the design, in one more query, only when the viewer is the owner.
- **Woods section.** It sits below the input groups and works like them: a collapsible group with one select per slot.
  - The default option reads "Default (Spruce)", naming the default wood.
  - A part option reads "<name> · <species>".
- **Under a chosen part:**
  - the need, such as "Needs 492 × 190.5 × 2.5 mm", or "Needs each of 2 pieces 492 × 190.5 × 2.5 mm";
  - the fit result;
  - a link to the part.
- **No parts.** A slot with no part of its category shows "No parts in this category" and a link to `/parts`.
- **Saving.** The choices are part of the designer's saved state: dirty, discard and Save work as for the values. Save writes the seven columns with the values.
- **Refused save.** A refusal, for example a part deleted in another tab, shows the usual save failure.

## Decided without the owner

- The minimum finished thicknesses: top 2.5 mm, back 2.5 mm, sides 2.0 mm. The others come from the model.
- The neck: shaft thickness, scarfed headstock and stacked heel; two pieces are a laminate across the width.
- What pieces mean for each slot (decision 5).
- The four new wood colours. They are not yet approved against a reference: screenshots go in the PR for review.
- Choices that keep the default material (decision 7).
- No Woods section for an administrator reading another user's design.

## Risks / Trade-offs

- **[Look not approved for the new woods]** → The default look is unchanged and still covered by the capture script. The new species are shown in PR screenshots for the owner to review; a later change can adjust the tokens.
- **[Requirement is a minimum, not a cutting plan]** → The check says whether a part is at least the finished size, not how to lay out the cut. The spec says "at least", and the need is shown so the luthier can judge the margin.
- **[A part used by two designs]** → Allowed. The inventory has no stock, as decided.
- **[Trigger cost]** → Seven primary-key lookups on a design write, which happens at "Save" only.

## Migration Plan

1. A migration adds the columns, grants, triggers and functions. The columns are nullable, so existing designs keep the default finish.
2. Rollback: drop the triggers, functions and columns. No other data depends on them.
