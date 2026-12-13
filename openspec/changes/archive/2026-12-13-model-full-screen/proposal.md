## Why

The 3D view shares the page with the designer's inputs, so the guitar is small, above all in the playing position. Luthiers want to look at the model on the whole screen and still move between the preset views there.

## What Changes

- Add a "Full screen" control to the 3D view. It shows the view on the whole screen, using the browser's full screen where it can and filling the window where it cannot (an iPhone, for example).
- In full screen, the preset views, "Reset view", "Reflection lines" and an "Exit full screen" control stay on screen, over the bottom of the view.
- "Exit full screen", the Escape key or the browser's own exit returns to the page, with the camera kept.
- On entering and leaving, a selected preset is framed again for the new size.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `guitar-3d-view`: a new requirement, Full Screen View.

## Impact

- `apps/web/src/components/designs/ModelViewer.tsx`: the control, the full screen layout and its exits.
- `apps/web/messages/{en,fr}.json`: "Full screen" and "Exit full screen".
- Component and end-to-end tests, `README.md`. No database change.
