## Context

The strip is drawn in three places: the default finish's `rosewoodBack` texture (`finish.ts`), the species texture of a two-piece Back (`woodTexture`, `centreStrip` in `woods.ts`) and the photo of a two-piece Back (`makePhoto`). The stage picks the back's material in `materialOf`: a loaded photo, else a chosen species, else the default finish. The trim (rosette, pickguard, `noPickguard`) already travels from the design row to the stage and to the story (`rowTrim`, `ModelTrim`).

## Goals / Non-Goals

**Goals:** a design without a back strip, on every view of its model.

**Non-Goals:** other strip patterns or colours; a strip on the plan or print template (they draw none today).

## Decisions

1. **Stored as `guitar_designs.no_back_strip boolean not null default false`**, read and written with the trim (`DesignTrim.noBackStrip`), like `no_pickguard`: existing designs keep their strip, and the story's `get_story_guitar` already gives every design column it does not exclude.
2. **The strip is part of a material's identity.** `woods.material(slot, wood, pieces, strip)` and `photoMaterial(…, strip)` include it in their cache keys; `woodTexture` and `makePhoto` wrap the board in `centreStrip` only when it is asked for. Without a strip and without a chosen part, the stage draws the default back as the rosewood species texture without the strip, rather than adding a second default texture.
3. **The switch lives under the Back choice**, as the strip belongs to the back, while its value rides in the trim state the Designer already saves and compares. It is disabled, reading "A one-piece back has no centre strip.", when the chosen Back part is one piece.

## Risks / Trade-offs

- Without a strip and without a chosen part, the default back uses the species texture, whose grain differs slightly from the default finish's.
