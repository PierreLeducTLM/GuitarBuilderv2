## Context

`shootGuitar` renders every view on one off-page stage at one portrait size (`shootSize`). The camera framing (`presetCamera`) already takes the camera's aspect into account, and the Playing position preset fits the guitar's length to the width ("wide").

## Goals / Non-Goals

**Goals:** a landscape Playing position photo as sharp as the others; a tidy grid.

**Non-Goals:** changing the 3D viewer, or the views themselves.

## Decisions

1. **Landscape views are a parameter of `shootGuitar`.** The caller lists which views lie down; the shoot resizes the stage to the swapped size before setting that view, so the camera frames it for the new shape, and back when the next view stands. Alternative: cropping a portrait render, rejected as it loses resolution.
2. **Same pixels, swapped.** The landscape photo is `height × width` of the portrait one (2532 × 1899 on an 844-point phone at 3×), so it stays within the GPU limits already checked.
3. **Grid of six columns on wide screens.** Four standing photos take one column each and the playing photo two, shown at 3:2 so its row height matches; on phones (two columns) it spans the row at 4:3. Putting it last keeps rows full.

## Risks / Trade-offs

- The order changes for visitors who knew the old one; the lightbox counter follows the new order.
