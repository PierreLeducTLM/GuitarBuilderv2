## Context

The presets are camera positions in the guitar's own frame (`views.ts`): a direction from the target and a part to frame. The stage moves the camera there with a short tween. The guitar stands upright: the neck along +Y, the top facing +Z.

## Goals / Non-Goals

**Goals:** a close view of the rosette, and a horizontal playing position, both as presets next to the others.

**Non-Goals:** a playing position switch for every view; a left-handed position; a player or a strap.

## Decisions

1. **Rosette preset.** The target is the soundhole's centre. The framed size is 1.3 times the rosette's outer diameter: the largest of the rings, the photo rosette and the soundhole. The direction is nearly straight on, slightly from the treble side and the tail ([0.18, −0.22, 1]), so the ring's thickness reads.
2. **Playing position is a turn of the guitar, not of the camera.** A preset gains a `roll`: the angle about the Z axis that the guitar group is turned by. It is 0 for every preset except Playing position. Turning the camera's up vector instead would make the orbit controls turn about the wrong axis afterwards. With the guitar turned, dragging still orbits as usual.
3. **The angle.** Playing position turns the guitar by −78° about Z. The neck, along +Y, then points right and 12° up, as a seated player holds it. The camera looks at the top nearly straight on ([0.12, −0.1, 1]). It frames the whole length across the view's width, with 45 % of it in height.
4. **One movement.** The stage tweens the guitar's turn with the camera, using the same easing. With reduced motion, both jump at once. A rebuild (a new design or new woods) keeps the current turn. "Reset view" goes to Three-quarter, so the guitar stands upright again.
5. **The camera in the world.** `presetCamera` returns the position and target in the world frame. These are the guitar-frame values turned by the preset's roll, so the camera faces the turned guitar.

## Risks / Trade-offs

- [The key light no longer falls on the top the same way when the guitar is turned] → acceptable; the light stays fixed like a studio, and the finish still reads.
- [A narrow phone view makes the horizontal guitar small] → the fit uses the width, so the whole guitar stays in view.
