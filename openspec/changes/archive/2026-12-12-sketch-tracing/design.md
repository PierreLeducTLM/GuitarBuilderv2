# Design

## Context

This is step 5 of the designer roadmap (`openspec/changes/archive/2026-12-12-guitar-design-core/design.md`): "Sketch photo to outline: a traced outline as a design's body shape".

What exists:
- **The outline model (`guitar-design`, Body Outline Curve).** Each side of the body is four cubic Bézier spans through five points: the neck end, the upper bout, the waist, the lower bout and the tail end. The shape's character is eight curve constants, from 0.05 to 0.95, stored with each design in `guitar_designs.curve`. The widths and positions are ordinary inputs. Decision 2 of `guitar-design-core` left change 5 to decide whether traced outlines fit this model or need several segments per span.
- **`body_shape`** names the built-in shape a design started from: Classical, Orchestra or Dreadnought. It is shown on the library card and in the designer's bar, and the "Body shape" select uses it.
- **The designer** holds its inputs as strings. "Changing the Body Shape" replaces the body values and curve after a confirmation, as an unsaved change.

The owner's answers of 2026-12-12 apply here:
- AI is not used at first: a fixed algorithm traces the sketch, and the user confirms it;
- the sketches will be small drawings, full-size templates, half outlines and tracings of real guitars.

The owner is not available for this change, so the decisions that would normally be theirs are listed under "Decided without the owner".

## Goals / Non-Goals

**Goals:**
- Turn a photo of any of those four kinds of sketch into a design's body shape, in a few taps.
- Show the user what was traced, and how far the result is from it, before anything changes.
- Keep the stored design format: a traced design is drawn, checked and saved like any other.

**Non-Goals:**
- Headstocks (step 6), soundholes, bridges and bracing.
- Correcting perspective, lens distortion or a photo taken at an angle.
- Shapes outside the model, such as cutaways or asymmetric bodies.
- Keeping the photo.

## Decisions

### 1. The user marks the two ends of the body

The user taps the neck end and the tail end of the body on the photo. Those two marks give:
- the centreline (any rotation of the photo works);
- the part of the drawing that is the body, which leaves out a drawn neck or headstock;
- the scale, with the body length the user types (the design's own body length by default).

The alternative was finding the body automatically. Guessing where a sketched neck stops is unreliable, and the user must type a length anyway, because a photo has no scale.

### 2. A fixed tracing algorithm, in `@gb/geometry`

The algorithm lives in `@gb/geometry`, as pure TypeScript, and runs on a grey image. The app converts the photo with a canvas.
1. **Ink.** A pixel is ink when it is darker than the mean of its neighbourhood (a square of side 1/40 of the image's long side) by at least 10 % of that mean and 12 grey levels. Lines are found; the even shadow of a table or a page edge is not.
2. **Small gaps closed.** The ink is grown by 1/500 of the long side, so a line drawn in several strokes stays one line.
3. **The outline line.** It is the ink connected to the ink nearest the tail mark (and the neck mark), searched within 4 % of the body length. The search stays between the two ends: whatever a drawn neck leads to is not the body. The soundhole, the bridge and other drawings inside the body are not connected to the outline, so they are ignored.
4. **Measuring the line.**
   - 301 rows across the centreline, and fans of rays from two points on it (at 25 % and 70 % of the length) for the shoulders and the tail, where a row would run along the line.
   - On each row and ray, the outermost crossing of the outline line, minus half the line's own width: the outline is the middle of the line.
   - A moving median over 5 neighbours removes single bad readings.
5. **Both sides or a half outline.** If a side is found on fewer than 80 % of the middle rows, the sketch is a half outline and the other side is mirrored from it. Otherwise each reading averages the two sides, which also cancels a centreline marked slightly off centre.

### 3. The trace is fitted to the eight-constant model

The traced points are fitted to the existing outline model:
- the lower bout is the widest point between 35 % and 97 % of the length;
- the waist is the narrowest point between 15 % of the length and the lower bout;
- the upper bout is the widest point between 3 % of the length and the waist;
- on a flat bout, the position is the middle of the readings within 0.25 mm of the extreme;
- widths and positions are rounded to 0.1 mm, like every value written into an input;
- each span's two constants are found by least squares (the squared distances from the traced points to the curve): a grid in steps of 0.05, then steps of 0.01 around the best.

The "largest gap" shown is the largest distance from a traced point to the fitted outline.
- **Why not a free curve.** It would follow any sketch exactly. But it needs a new stored format, a new server check, a 3D model and a plan for free curves, and the typed widths would no longer move the outline. Tests on drawn Classical, Orchestra and Dreadnought sketches land within 2 mm of the drawn outline, which is within the width of a pencil line on a full-size template. The gap is shown, so a sketch the model can't follow is visible.
- **Accuracy is a property of the algorithm, tested in `@gb/geometry`.** The tests draw each built-in shape, with its soundhole, bridge and neck lines, noise and a slight rotation. Further tests cover a half outline, a thick line, a gap in the line, a dark table edge, and a photo upside down.

### 4. A new shape value, `traced`

`body_shape` gains the value `traced`, named "Traced" ("Tracé" in French).
- **Built-in shapes stay unchanged.** "Traced" is not offered by "New Design".
- **The "Body shape" select** lists "Traced" only for a traced design. Choosing a built-in shape replaces the traced body after the usual confirmation.
- **Other values are refused.** The database check accepts `traced` and still refuses any other unknown value.
- Existing designs are not touched.

### 5. Using a trace

"Use this outline" sets:
- the shape to "Traced";
- the curve constants;
- the body length, the three widths and the three positions.

Nothing else changes: the depths, the soundhole, the neck, the bridge, the headstock and the woods stay as they are. It is an unsaved change, like changing the shape, so "Save" stores it, and leaving asks first. Values outside the designer's ranges show the designer's usual errors. For example, a sketch traced at a body length that makes the lower bout wider than 460 mm. Nothing is clamped silently.

### 6. The photo stays on the device

The dialog reads the file with `createImageBitmap`, which applies the photo's EXIF orientation. It scales the image so that its long side is at most 1200 px, and converts it to grey in a canvas. The original file is not kept. Nothing is uploaded, so no storage, policy or quota is needed. The tracer takes well under a second on a laptop. It runs on the main thread after the dialog shows "Tracing…".

### 7. The dialog

A workbench dialog (`size="xl"`, which fills a phone's screen) titled "Trace a Sketch".
1. **Choose.** "Choose photo" accepts images. On a phone it also offers the camera. A hint asks for a photo taken from straight above, with the whole body in view.
2. **Mark.**
   - The photo is shown with a prompt: "Tap the neck end of the body", then "Tap the tail end of the body". Each tap places the next mark.
   - The marks are buttons. The arrow keys move a focused mark by 1 px of the image, or 10 px with Shift, so marking works without a pointer.
   - "Start over" clears the marks. The "Body length" field defaults to the design's body length.
   - "Trace" is enabled once both marks are placed and the length is valid.
3. **Result.**
   - Over the photo: the traced line in amber (`amber-ink`) and the fitted outline in dashed teal (`teal-ink`), each over a wider `panel` halo so it reads on any photo, with a legend. A photo has no fixed ground to check contrast against, so the halo provides one.
   - Below: the seven values and "Largest gap: 1.2 mm", plus "Half outline, mirrored" when it was one.
   - When the gap is over 3 mm, a warning suggests checking the marks.
   - Buttons: "Use this outline", "Start over" and "Cancel".
4. **Failures.** One message per reason, with the marks kept so the user can move them and trace again.

The dialog does not close on a backdrop click (`dismissOnOutsideClick={false}`), so a stray tap does not lose the marks.

## Decided without the owner

- The photo is never uploaded or kept.
- A trace is fitted to the existing eight-constant model; the gap is shown rather than a free curve stored.
- The user marks the two ends and types the body length; nothing is detected automatically.
- A half outline is recognised and mirrored automatically.
- The warning threshold of 3 mm for the gap.
- The positions come from the photo too, even where a flat bout makes them imprecise. The outline still matches within the gap shown, and the user can change them.
- The shape name "Traced", not offered for new designs.
- Images are scaled to 1200 px on the long side.

## Risks / Trade-offs

- **[A photo taken at an angle]** → Widths come out wrong in proportion. The hint asks for a photo from straight above. The user sees the fitted outline over the photo and the values before using them.
- **[Sketches the model can't follow]** → For example a cutaway or a very pointed tail. The gap shows it, and the warning appears over 3 mm. A later change can add a free curve if luthiers need it.
- **[Busy drawings]** → Dimension lines, arrows or a grid touching the outline can pull the outermost crossing outward. The median filter removes single readings. Long attached lines show as a large gap.
- **[Phone performance]** → The image is at most 1200 px and the tracer is linear in its pixels. If it proves slow, it can move to a web worker without changing its interface.

## Migration Plan

1. Migration `20261216120000_traced_shape.sql` replaces the `body_shape` check with one that also accepts `traced`. It is additive, and rows are not touched.
2. Rollback: set traced designs back to a built-in shape name, then restore the old check. The curve and values stay valid either way.

## Open Questions

- Should a traced design keep a small thumbnail of the photo? Not now: the photo is not kept, as decided.
