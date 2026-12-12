## Context

`design-woods` lets the owner choose a part for each of seven wood slots. The 3D view (`guitar-3d-view`) then paints the slot's meshes with a procedural texture for the part's species (`model3d/woods.ts`). Part photos live in the private `part-photos` bucket and are read through signed links that expire after one hour (`parts-inventory`: Private Photo Storage). The designer page already loads the owner's wood parts on the server (`listWoodParts`).

The owner asked for this change directly and asked that it be committed to `main`. The choices the owner did not make are listed under "Decided without the owner".

The UV maps of the model decide how a photo can be laid out:
- **Top and back:** planar. u runs across the widest width of the body (2 × widest half-width) and v along the body length, so the body's bounding box maps to the unit square.
- **Sides:** a strip. u runs once around the outline and v across the depth.
- **Neck, fretboard and bridge:** u and v are scaled in millimetres and repeat. A photo of a blank does not map onto these carved shapes in any meaningful way.

## Goals / Non-Goals

**Goals:**
- The top, back and sides show the actual board the luthier chose.
- No stretching: a photo keeps its proportions on the model.
- Nothing gets worse: without a photo, or when a photo fails, the model looks exactly as before.

**Non-Goals:**
- No photo on the neck, fretboard, bridge or binding.
- No choice of which photo, no cropping tool and no colour correction. The cover photo is used as it is.
- No change to the Woods choices, the fit check or what is stored.

## Decisions

### 1. The cover photo, signed on the server with the parts

`listWoodParts` signs `photos[0]` of each wood part in one `createSignedUrls` call, as `listOwnParts` does for cards, and returns it as `photoUrl` (null when there is no photo or it cannot be signed). Only the owner's page calls `listWoodParts`, so only the owner gets the links.

- **Alternative considered:** sign on the client when a part is chosen. Rejected: it would add a round trip per choice and a second place that signs links.

### 2. Cover fit in millimetres

A photo is laid on a region of the surface whose size in millimetres is known:
- the top or back: 2 × widest × L, or widest × L for each half of a two-piece part;
- the sides: the perimeter × the tail depth, or half the perimeter for each piece.

The photo turns a quarter turn when its long side would otherwise lie across the region's long side, because a board's grain runs along its length. It is then scaled to cover the region and centred, and the excess is cropped. The texture canvas is mapped to the unit square by the UVs, so drawing the cropped photo over the canvas region gives the right proportions on the model. The design's sizes are part of the material's key, so a change of size redraws the photo.

### 3. Bookmatch from the photo

A two-piece Top or Back shows the photo on one half of the body and its mirror image on the other. Two-piece Sides do the same for each half of the perimeter. In the parts inventory a part's width is one piece's width (parts-inventory), so its photo most likely shows one piece. A two-piece Back keeps its centre strip.

### 4. Loading

- **One load per photo.** Each photo URL is loaded once per viewer with `crossOrigin = "anonymous"` and drawn on a canvas, which becomes the texture.
- **Fallback while loading or on failure.** Until it is ready, and if it fails, the slot shows what it would show without a photo. When it is ready, the stage repaints without moving the camera.
- **Disposal.** Materials and textures are disposed with the viewer.
- **Expiry.** A signed link expires after an hour. A photo that fails then keeps the species finish until the page is reloaded.

### 5. The Woods group says so

Under a Top, Back or Sides choice whose part has a photo, the group shows "The 3D view shows this part's photo." in place of "The 3D view shows the default wood for this part." For Neck, Fretboard, Bridge and Binding, nothing changes.

## Decided without the owner

- The cover photo (the first one) is the photo used.
- Only the Top, Back and Sides use photos.
- A two-piece part is bookmatched from its photo.
- A photo is turned so that its long side runs along the board's grain.
- The gloss of the finish is kept on top of the photo.

## Risks / Trade-offs

- **[A photo of a joined pair]:** a two-piece part photographed already joined shows a double bookmatch. → Accepted. Changing the part to one piece shows the photo whole.
- **[Lighting and background in photos]:** a photo with uneven light, or a background around the board, shows on the model as it is. → The cover fit crops to the board's proportions, which removes most of the background. Better photos give a better model.
- **[Large photos]:** photos of up to the part photo size limit are drawn once onto a canvas of at most 1024 × 2048 or 2048 × 256 pixels, so memory stays bounded.
