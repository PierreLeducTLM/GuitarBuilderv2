## Why

The story's guitar photos are rendered at 720 × 960 pixels. Opened full size or zoomed in, especially on a phone or a high-density screen, they are blurred.

## What Changes

- Each photo is as tall as the visitor's screen's longer side in device pixels, at least 1600 and at most 2880 pixels, and within what the browser's GPU can draw; still portrait (3:4).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `build-story-sharing`: Story Guitar Photos says how sharp the photos are.

## Impact

- `apps/web/src/lib/designs/model3d/shoot.ts` (`shootSize`) and its unit test; the review capture logs the photo size.
