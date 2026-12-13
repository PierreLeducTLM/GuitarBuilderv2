## Why

The Playing position view lays the guitar on its side, as it is held. In a portrait (3:4) photo it fills only a thin band across the middle, with empty space above and below.

## What Changes

- The Playing position photo is landscape (4:3), the same pixels as the other photos with the sides swapped; the other four stay portrait (3:4).
- It moves last in the order (Three-quarter, Front, Back, Headstock, Playing position) and spans two cells of the photo grid, so the four standing photos share a row on wide screens and two rows of two on phones, with the playing photo across the bottom.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `build-story-sharing`: Story Guitar Photos gives the new order and the landscape Playing position photo.

## Impact

- `apps/web/src/lib/designs/model3d/shoot.ts` (`viewSize`, landscape views in `shootGuitar`) and its unit test.
- `apps/web/src/components/story/StoryGuitarPhotos.tsx` (order, grid) and its test; the story-guitar end-to-end test's order.
