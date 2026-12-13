## Context

The `design-trim` capability gives a design a Pickguard slot: null for the default pickguard, or one of the owner's Pickguard parts. The pickguard exists only on the 3D model; the plan and the print outputs do not draw it.

## Goals / Non-Goals

**Goals:**
- Let the owner choose no pickguard.
- Keep "None" with the design, checked on the server.

**Non-Goals:**
- Changing the default for existing or new designs: a classical design still starts with the default pickguard, as it does today.

## Decisions

### 1. A boolean column, not a sentinel part

`guitar_designs.no_pickguard boolean not null default false`. The slot column stays a foreign key to `parts`. A check refuses `no_pickguard` together with a `pickguard_part_id`, so the two cannot disagree. A part deleted or moved out of the category still empties only the slot (`clear_moved_part`); "None" is untouched.

### 2. One select

The Pickguard select reads "Default", "None", then the owner's parts. Choosing "None" clears the slot; choosing a part or "Default" clears "None". The select shows even without Pickguard parts, with the "No parts in this category" note and the link to Parts below it.

### 3. Model

`Trim.noPickguard` makes `guitarModel` return an empty pickguard outline. The 3D geometry already builds an empty mesh from an empty list. The read-only view gets `noPickguard` too, since it is not private.

## Risks / Trade-offs

- **Warnings:** with no pickguard there is nothing to warn about, so the pickguard warnings are left out.
