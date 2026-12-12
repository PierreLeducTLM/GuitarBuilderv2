# Proposal

## Why

Luthiers often start a guitar from a drawing: a small sketch, a full-size template, a half outline, or a tracing of a real guitar. Step 5 of the designer roadmap (`openspec/changes/archive/2026-12-12-guitar-design-core/design.md`) turns a photo of such a drawing into the body shape of a design. The owner decided on 2026-12-12 that no AI is used at first: a fixed algorithm traces the sketch, and the user checks the result before it is used.

## What Changes

- **"Trace from photo" in the Body group** opens a dialog that:
  - takes a photo of a sketch (or a camera shot on a phone);
  - asks the user to mark the neck end and the tail end of the body on it;
  - asks for the body length in mm, which sets the scale.
- **A fixed tracing algorithm.** It finds the ink line through the two marks and measures it across the centreline. A half outline is mirrored. The result is fitted to the designer's outline model: three widths, three positions and eight curve constants.
- **A result to confirm.** The dialog shows the traced line and the fitted outline over the photo, the values, and the largest gap between them. The user chooses "Use this outline", "Start over" or "Cancel".
- **A new body shape, "Traced".** Using a trace sets the design's shape to "Traced", with its own curve and body values. The soundhole, the depths, the neck, the bridge and the headstock are kept. The change is unsaved until "Save".
- **Privacy.** The photo is processed on the device. It is never uploaded or stored.

## Capabilities

### New Capabilities

- `sketch-tracing`: the trace dialog, marking the ends, the tracing algorithm and its accuracy, the result and its failures, using a trace, and the "Traced" shape.

### Modified Capabilities

- `guitar-design`:
  - "Changing the Body Shape": a traced design shows "Traced", and choosing a built-in shape replaces it;
  - "Persisted Design Attributes": the stored shape can be "Traced".

## Impact

- **Database:** a migration lets `body_shape` be `traced`. pgTAP tests cover it.
- **Packages:**
  - `@gb/geometry` gains the tracer (`traceSketch`, `fitOutline`), with tests on drawn sketches of the three shapes;
  - a test helper draws them.
- **App:**
  - the trace dialog and the photo loader (canvas, in the browser);
  - the "Traced" shape in the designer, the library and the shape select;
  - new messages in English and French.
- **Tests:**
  - unit tests (tracer and fit);
  - component tests (dialog, designer);
  - end-to-end tests with a drawn sketch on desktop and phone;
  - the fake Supabase server accepts the new shape.
- **Out of scope:**
  - tracing a headstock (step 6);
  - tracing the soundhole, the bridge or the bracing;
  - correcting the perspective of a photo taken at an angle;
  - outlines that the eight-constant model cannot follow (a cutaway, for example).
