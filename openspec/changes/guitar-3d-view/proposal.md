# Proposal

## Why

Step 1 of the guitar designer gives exact flat geometry: outline, frets, nut, saddle, bridge and headstock. A luthier judges an instrument by how it looks in the round, and the original request asked for a realistic 3D guitar. Step 2 of the roadmap turns a design into that model. The flat geometry is already tested, so the model can be generated from it rather than drawn.

The owner chose the scope on 2026-12-12:
- steel-string designs first;
- a Plan / 3D switch in the designer;
- a spruce top with rosewood back and sides as the default finish;
- review by a rotatable page plus fixed stills.

A throwaway prototype built from the real geometry set the look. Its stills and page are in this change's `look/` folder, and move to `docs/design/guitar-3d-look/` when the change is applied.

## What Changes

- **Body depth.** A design gets two new inputs under "Body": "Depth at neck end" and "Depth at tail", in mm.
  - Each built-in shape gets default depths, which are replaced when the shape is changed.
  - Existing designs take their shape's defaults.
  - The server checks the ranges and the rule that the tail is at least as deep as the neck end.
- **A Plan / 3D switch** above the drawing in the designer.
  - The designer opens on Plan.
  - `?view=3d` reopens the 3D view.
  - Switching keeps unsaved changes.
- **A 3D model generated from the design** for steel-string designs:
  - the outline, frets, nut, saddle line, bridge footprint, fretboard and headstock paddle come from `@gb/geometry`, exactly as in the plan;
  - the sides follow the two depths;
  - fixed construction choices: a flat top, a back arched 4 mm, a 6 mm fretboard, a headstock tilted back 14°, a U-shaped neck growing into the heel, a belly bridge on the plan's footprint, six 3+3 tuners and six strings.
- **A default finish:**
  - Sitka spruce top; East Indian rosewood back and sides with a centre strip;
  - mahogany neck; ebony fretboard, bridge and pins;
  - bone nut and saddle; ivoroid binding with black purfling; an abalone rosette;
  - a tortoise pickguard on the treble side; nickel frets; chrome tuners; bronze and steel strings.
- **Viewing.** Drag to orbit and scroll or pinch to zoom. Six preset views: Front, Three-quarter, Side, Back, Headstock and Bridge. "Reset view".
- **A "Reflection lines" check** that shows the body as a striped mirror, so a kink in the outline is visible.
- **Live update.** The model follows every valid input change. While an input is invalid it keeps the last valid model, marked "Fix input errors to update the 3D view".
- **Other cases:**
  - a classical design shows "The 3D view is available for steel-string designs for now.";
  - without WebGL the view shows "Your browser can't show the 3D view.", and Plan still works.
- **Accessibility:** the model is announced as "3D view of <name>" and described by the readouts. Every control works from the keyboard. Moves between views are not animated when reduced motion is requested.
- **Look bar.** The stills approved by the owner (`docs/design/guitar-3d-look/`) are the reference the implementation is reviewed against.
- **English and French** for every new string.
- **Decided open question:** the library card keeps the body outline drawing, not a 3D thumbnail.

## Capabilities

### New Capabilities
- `guitar-3d-view`: the 3D model of a design. Covers:
  - how the model is generated from the flat geometry and the depths;
  - the default finish;
  - viewing and preset views;
  - the reflection-line check;
  - live update;
  - the classical and no-WebGL cases;
  - accessibility and localization.

### Modified Capabilities
- `guitar-design`:
  - **Built-in Body Shapes:** default depths per shape.
  - **Body Inputs:** two depth inputs with ranges and a rule.
  - **Changing the Body Shape:** the depths are replaced too.
  - **Designer Page:** the Plan / 3D switch.
  - **Persisted Design Attributes:** stored depths, server checks, and defaults for designs stored before depths existed.
  - **Design Localization:** French depth labels.

## Impact

- **Database:** one additive migration on `public.guitar_designs`.
  - Adds `depth_neck_mm` and `depth_tail_mm` with range checks and a table check that the tail is at least as deep as the neck end.
  - Backfills existing rows from their shape.
  - Extends the insert and update column grants.
  - pgTAP tests for the checks and the grants.
- **`@gb/geometry`:**
  - depth defaults and limits;
  - a pure, DOM-free model builder that returns mesh data (positions, normals, uvs, indices, a part and a material id) for each part, tested against the spec's numbers;
  - an outline tangent check.
- **`@gb/ui`:** finish colour tokens for the materials, so the app keeps "design tokens only".
- **`apps/web`:**
  - adds the `three` dependency (bundled from npm, no CDN), loaded only when the 3D view is opened;
  - new components for the switch, the viewer and its controls;
  - depth fields in the form, the columns list, duplicate and save;
  - messages in `en` and `fr`;
  - unit, component and Playwright tests (SwiftShader WebGL in CI).
- **Docs:** `docs/design/guitar-3d-look/` holds the approved stills and the prototype page as reference. The README's Designs section gains the 3D view.
- **No change** to access rules: the 3D view reads the same design the plan reads.
