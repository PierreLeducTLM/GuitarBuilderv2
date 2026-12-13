## Why

A part's cover photo is a photo of the bare, sanded board. Shown as it is on the 3D model, it looks pale and flat next to the species finishes, which are drawn as finished wood. On a finished instrument the finish wets the wood: light woods such as spruce change little, while dark woods such as rosewood deepen a lot and gain contrast. The owner mostly finishes with blonde shellac and wants the model to look like the finished instrument.

## What Changes

- Part photos on the model's Top, Back and Sides are shown as under a blonde shellac finish: each pixel is darkened by a wetting model that acts more on darker wood, then given the shellac's pale amber tint. The photo itself, in the parts inventory, is unchanged.
- The species finishes (no photo) are unchanged: they already show finished wood.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `design-woods`: adds Finished Look of Part Photos.

## Impact

- `apps/web/src/lib/designs/model3d/shellac.ts` (the wetting and tint, pure) and its unit test; `woods.ts` applies it after drawing a photo.
- Every place the model is drawn: the designer's 3D view, the story's photos and 3D viewer, the review captures.
