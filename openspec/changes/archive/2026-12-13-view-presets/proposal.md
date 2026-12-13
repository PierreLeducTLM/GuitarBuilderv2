## Why

The 3D view's presets show the whole guitar upright or one part close up. Luthiers want to look closely at the rosette, which the Front view shows too small. They also want to see the guitar as it is held when played, rather than standing upright.

## What Changes

- Add a "Rosette" preset: the camera close on the soundhole, framing the rosette (from a part's photo or the default rings).
- Add a "Playing position" preset: the guitar lies as an audience sees a right-handed player hold it. The body is on the left and the neck points right, raised slightly, with the top facing the viewer.
- Choosing any other preset, or "Reset view", stands the guitar upright again. The turn is part of the camera's short movement, unless the user asks for reduced motion.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `guitar-3d-view`: Preset Views lists the two new presets and how Playing position turns the guitar.

## Impact

- `apps/web/src/lib/designs/model3d/views.ts`: the two presets, and the guitar's turn for each preset.
- `apps/web/src/lib/designs/model3d/stage.ts`: turns the guitar with the camera's movement, and keeps the turn when the guitar is rebuilt.
- `apps/web/messages/{en,fr}.json`: the two preset names.
- Unit and end-to-end tests, the review capture and `README.md`. No database change.
