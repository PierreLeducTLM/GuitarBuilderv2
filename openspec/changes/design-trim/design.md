## Context

- **Wood slots already exist.** `design-woods` gives a design seven wood slots, each holding one of the owner's parts. `part-photos-on-model` shows a wood part's cover photo on the top, back and sides.
- **The model's rosette and pickguard are generated.** In `guitar-3d-view`, the rosette is six fixed rings (purfling, binding, abalone) beyond the soundhole's radius. The pickguard is a fixed shape that follows the rosette on the treble side (`guitarModel` in `@gb/geometry`).
- **The parts inventory has no motif data.** It has Rosette and Pickguard categories, and parts with up to eight private photos, but nothing that says where the rosette or pickguard is in a photo, or how big it is.

The owner chose on 2026-12-13:
- the images come from the parts inventory;
- the rosette is drawn at its real size;
- the pickguard takes both its motif and its shape from the photo.

The owner was not asked about anything else; those choices are listed under "Decided without the owner".

## Goals / Non-Goals

**Goals:**
- The 3D model shows the owner's own rosette and pickguard, at their real sizes.
- Preparing a photo takes a few clicks and is done once per part, not once per design.
- The server enforces the same rules as for the wood slots, and checks the stored marks.

**Non-Goals:**
- No automatic detection of the rosette or the pickguard in a photo.
- No perspective correction: photos are expected to be taken straight on.
- No rosette or pickguard on the 2D plan or the printed templates. They draw neither today.
- No rotation of the rosette's motif. The photo's top faces the neck.

## Decisions

### 1. The marks belong to the part: `parts.motif`

A nullable `jsonb` column holds the marks. They are in the photo's own pixels, with the size of the photo they were made on, so they do not depend on how the photo is shown:
- **Rosette:**
  ```
  {"kind":"rosette","photo":"<name>","size":[w,h],"centre":[x,y],"inner":ri,"outer":ro,"diameter":mm}
  ```
- **Pickguard:**
  ```
  {"kind":"pickguard","photo":"<name>","size":[w,h],"outline":[[x,y],…],"length":mm}
  ```

`part_motif_is_valid(category, photos, motif)` checks the following in a check constraint:
- the kind is the part's category;
- the photo is one of the part's photos;
- the size is 1 to 20000 px;
- **rosette:** the centre is on the photo, 0 < inner < outer, the outer circle stays on the photo give or take 5 %, and the diameter is 40 to 250 mm;
- **pickguard:** 3 to 200 points on the photo, and a length of 30 to 400 mm.

A `before update` trigger clears the motif when the category changes or its photo is removed. The check therefore never blocks those edits.

- **Alternative considered:** the marks on the design. Rejected: the same rosette would have to be marked again for every design, and the marks describe the photo, not the design.

### 2. Real size by similarity

- **Rosette:** one scale, s = diameter / (2 × outer) mm per px. The ring on the model runs from max(inner × s, the soundhole's radius) to diameter / 2, centred on the soundhole.
  - Its texture is the square of the photo centred on the marked centre, 2 × outer px across. It is drawn on a canvas filled with the top's base colour, so whatever lies beyond the photo's edge is not black.
  - The planar UVs map the square of side `diameter` around the soundhole's centre onto that texture.
- **Pickguard:** s = length / the largest distance between two outline points.
  - **Smoothing:** the clicked outline is smoothed with a closed Catmull-Rom spline (8 samples per click) so a dozen clicks give a smooth pickguard.
  - **Placement:** the outline is scaled to mm and centred on its area centroid. It is then turned by the design's rotation and moved to the default pickguard's area centroid plus the design's offsets. At rotation 0, the photo's top faces the neck and its right faces the treble side (+x), as in the front view.
  - **Texture mapping:** every vertex's UV comes from undoing that placement, back to photo pixels (u = x / w, v = 1 − y / h). The photo is the texture as it is, at most 2048 px on its long side.

### 3. Pickguard position on the design

Three columns: `pickguard_offset_x_mm` and `pickguard_offset_y_mm` (−150 to 150 mm) and `pickguard_rotation_deg` (−180 to 180), not null, default 0.
- The designer shows them as "Across", "Along" and "Rotation" when a prepared pickguard is chosen. They validate like the other inputs.
- They are saved with "Save", count as unsaved changes and are copied by "Duplicate".

### 4. Slots and rules

- **Columns:** `rosette_part_id` and `pickguard_part_id` reference `parts` with `on delete set null`.
- **Checks:** `check_design_woods` and `clear_moved_part` are replaced by versions that also cover the two new slots, so one trigger checks all nine slots.
- **Designer types:** in `@gb/geometry`, `WOOD_SLOTS` stays at seven, and `TRIM_SLOTS = ["rosette", "pickguard"]` is new.

### 5. Model and loading

- **Inputs:** `guitarModel(design, trim?)` takes the rosette's ring (inner and outer radius) and the placed pickguard outline. Without them it is unchanged.
- **Waiting for the photo:** the 3D stage builds with a rosette or pickguard only once its photo has loaded, and rebuilds when it does. Until then, and if the photo fails, the model keeps the default rings or pickguard.
- **Caching:** photos load once per viewer, as for wood parts. A rosette photo or pickguard photo is drawn once per motif.

### 6. Warnings

`trimWarnings(design, trim)` in `@gb/geometry` adds four warnings to the designer's list:
- `pickguardPastEdge`: a point of the pickguard lies outside the body's outline;
- `pickguardOverSoundhole`: a point lies within the soundhole;
- `pickguardOverRosette`: with a prepared rosette, a point lies within its outer radius;
- `rosetteInsideSoundhole`: the rosette's inner radius is more than 0.5 mm inside the soundhole's radius.

### 7. The dialogs

"Prepare for the 3D model" on the part page is shown to the owner of a Rosette or Pickguard part with photos. The dialog:
- shows the part's photos to choose from, defaulting to the prepared photo or else the cover;
- shows the chosen photo to click on, with keyboard support as in the trace dialog;
- **Rosette:** marks 1, 2 and 3 (centre, inner edge, outer edge) and an "Outer diameter" field; it shows the inner diameter that follows;
- **Pickguard:** a point per click, "Undo last point", "Start over" and a "Length" field.

"Save" writes `motif` through the client under the owner's policy. "Remove" clears it.

### 8. The neck side of a photo

The owner's first example photo had the neck pointing to the photo's right, so "the photo's top faces the neck" would have turned the rosette a quarter. Both dialogs therefore ask "Neck side of the photo": Top, Right, Bottom or Left. The answer is stored with the marks as `neck`. Migration `20261219130000_design_trim_neck.sql` replaces `part_motif_is_valid` so that `neck` is optional and must be one of the four; marks stored before it have the neck at the top.

On the model the photo is only turned, never mirrored:
- **Rosette:** the texture is drawn turned about its centre (`neckTurn`).
- **Pickguard:** the outline's offsets are turned onto the top (`photoToTop`) before the design's rotation. The texture coordinates stay the photo's.

The rosette texture is clear outside the outer circle and fades over its last 6 %, so the model's own top shows around it, whatever its wood or photo.

## Decided without the owner

- **Neck side, no free rotation.** The rosette turns only by quarters, from the photo's neck side.
- **Pickguard placement:**
  - the clicked outline is smoothed;
  - the pickguard's real length is its largest extent;
  - it starts on the default pickguard's centroid.
- **The four warnings,** and the 0.5 mm tolerance.
- **Ranges:**
  - rosette diameter 40 to 250 mm;
  - pickguard length 30 to 400 mm;
  - offsets ±150 mm;
  - rotation ±180°.
- **Fallback:** the default rosette and pickguard show while the photos load or when they fail.

## Risks / Trade-offs

- **[A photo taken at an angle]:** the rosette marks fit a circle, so an oblique photo gives an oval motif squeezed into a ring. → The dialog asks for a straight-on photo.
- **[Clicking an outline is coarse]:** → The smoothing and up to 200 points keep it accurate enough for a model.
- **[A pickguard turned the wrong way in its photo]:** → The rotation in the designer fixes it. Mirroring is not offered; a pickguard photographed face down is the wrong photo.
