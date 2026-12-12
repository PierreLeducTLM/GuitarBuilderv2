## Why

The owner chooses real inventory parts for a design's woods, and each part can have photos of the actual board. The 3D view shows only a generic finish for the part's species, so two spruce tops look the same. The owner asked on 2026-12-12 that the model show the part's photo instead: "if I select a top from the part in the design, the top of the guitar in the 3D rendering should be this photo."

## What Changes

- When a chosen Top, Back or Sides part has photos, the 3D model shows its cover photo (its first photo) on that surface in place of the species finish.
  - The photo covers the surface without being stretched.
  - A two-piece part is bookmatched from the photo: one half of the body shows the photo, the other half its mirror image. A two-piece Back keeps its centre strip.
- The species finish stays while the photo loads, and stays if the photo cannot be loaded.
- Neck, Fretboard, Bridge and Binding keep the species finish.
- Under a Top, Back or Sides choice whose part has a photo, the Woods group says "The 3D view shows this part's photo."
- The designer loads a signed link to the cover photo of each of the owner's wood parts. Only the owner gets these links, as for the other part photos.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `design-woods`: Woods on the Model now defers to a part's photo. A new requirement, Part Photos on the Model, says where the photo is shown and how.

## Impact

- `apps/web/src/lib/parts/queries.ts`: `listWoodParts` signs the cover photo of each wood part, and `WoodPart` gains `photoUrl`.
- `apps/web/src/lib/designs/model3d/woods.ts` and `stage.ts`: photo materials, loaded once per photo and repainted when ready.
- `apps/web/src/components/designs/Designer.tsx`, `DesignWoods.tsx` and `ModelViewer.tsx`, plus the messages in English and French.
- No database change: photos are already stored privately in `part-photos`, and signed links follow the existing Storage policies.
