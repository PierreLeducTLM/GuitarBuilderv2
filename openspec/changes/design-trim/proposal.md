## Why

A luthier builds with a real rosette and a real pickguard, bought or made, and wants the 3D model to show them. The owner asked on 2026-12-13 to "import" a rosette image, of a rosette alone or already inlaid in a top, and see its motif on the guitar, and to do the same for the pickguard. The owner chose these answers:
- **Source:** the images come from the parts inventory, which already has Rosette and Pickguard categories with photos.
- **Rosette size:** the rosette is drawn at its real size.
- **Pickguard:** the pickguard takes both the motif and the shape from its photo.

## What Changes

- **Preparing a part for the model.** On the page of a Rosette or Pickguard part with photos, "Prepare for the 3D model" opens a dialog on one of its photos:
  - **Rosette:** the owner marks the centre, the inner edge and the outer edge of the ring, and enters the rosette's outer diameter in mm.
  - **Pickguard:** the owner clicks around the pickguard's outline, and enters its length in mm.

  The marks are saved with the part, so every design that uses it shows the same rosette or pickguard.
- **Two new slots.** A design gets Rosette and Pickguard slots in a new "Rosette and pickguard" group below Woods. The rules are those of the wood slots: only the owner's parts of the category, saved with "Save", copied by "Duplicate", emptied when the part is deleted or moves to another category.
- **Rosette on the model.** A prepared rosette replaces the default rosette rings with the photo's ring, at its real size, centred on the sound hole.
- **Pickguard on the model.** A prepared pickguard replaces the default pickguard with the traced shape at its real size, showing the photo.
  - It starts where the default pickguard is.
  - The design's "Pickguard position" (across, along, rotation) moves and turns it.
- **Warnings.** New warnings say when the pickguard goes past the body's edge, over the sound hole or over the rosette, and when the rosette's inner edge is inside the sound hole.
- **Privacy.** Only the owner's page receives signed links to these photos, as for wood parts.

## Capabilities

### New Capabilities

- `design-trim`: the rosette and pickguard slots of a design, preparing their photos, and showing them on the 3D model.

### Modified Capabilities

None. `design-woods`, `parts-inventory` and `guitar-3d-view` keep their requirements. The default rosette and pickguard remain those of `guitar-3d-view` when a slot is empty.

## Impact

- **Database:** a migration adding:
  - `parts.motif` (jsonb) with a validation function and a trigger that clears it;
  - `guitar_designs.rosette_part_id` and `pickguard_part_id`;
  - three pickguard position columns;
  - the slot checks extended to the two new slots.

  The pgTAP tests and `@gb/db` types are updated.
- **`@gb/geometry`:**
  - the traced pickguard's placement;
  - a model description that takes a rosette and a pickguard;
  - the trim warnings.
- **App:**
  - a "Prepare for the 3D model" dialog on the part page;
  - the "Rosette and pickguard" group and the pickguard position inputs in the designer;
  - photo meshes and textures in the 3D view;
  - English and French messages.
- **Fake Supabase server and end-to-end tests.**
