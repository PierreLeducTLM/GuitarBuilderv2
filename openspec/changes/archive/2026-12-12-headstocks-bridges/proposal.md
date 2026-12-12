# Proposal

## Why

Every design has had one plain paddle headstock and one generic bridge. Step 6 of the designer roadmap (`openspec/changes/archive/2026-12-12-guitar-design-core/design.md`) adds a choice of headstock and bridge shapes. It also adds a headstock traced from a sketch, the way step 5 traces a body. The owner decided on 2026-12-12 that tracing uses a fixed algorithm, not AI, and that the user confirms the result.

## What Changes

- **Headstock shape**, in the Headstock group: Paddle (today's shape and the default), Tapered or Crowned, or Traced.
  - A tapered headstock narrows towards the nut.
  - A crowned headstock has an arched end.
  - A traced headstock follows a photographed sketch.
- **"Trace headstock from photo"** opens the trace dialog in a headstock mode:
  - the marks are the middle of the nut and the tip;
  - the scale is the headstock length;
  - the result sets the headstock's outline, width and length.
- **Bridge shape**, in the Bridge group: Belly (the steel-string default, today's model bridge), Rectangle (the classical default) or Pyramid. The footprint, and so every number, stays the same; the shape changes the plan and the 3D model.
- **The plan and the 3D model** draw the chosen shapes. The tuners follow the headstock's edge.
- **Storage.** The shapes and the traced outline are stored with each design and checked by the server. Existing designs get a paddle headstock and their type's default bridge, which is how they look today.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `guitar-design`:
  - "Bridge and Headstock Inputs" gains the two shape selects;
  - "Generic Bridge and Headstock" becomes "Bridge and Headstock Shapes";
  - "Persisted Design Attributes" stores the shapes and the traced outline.
- `guitar-3d-view`: "Model Follows the Flat Geometry" and "Construction of the Model" build the chosen headstock and bridge.
- `sketch-tracing`: adds "Tracing a Headstock" and "Headstock Tracing Algorithm".

## Impact

- **Database:** a migration adds `headstock_shape`, `headstock_outline` and `bridge_shape` to `guitar_designs`, with checks and a backfill. pgTAP tests cover them.
- **Packages:**
  - `@gb/geometry` gains the headstock shapes (`headstock`, `headstockHalfWidth`), the bridge shapes (`bridgeShapeOf`, `bridgeLines`, `bridgeCornerRadius`) and the headstock tracer (`traceHeadstock`);
  - `@gb/db` types gain the columns.
- **App:**
  - the two selects and the trace action in the designer;
  - the trace dialog's headstock mode;
  - the plan and the 3D bridge;
  - messages in English and French.
- **Tests:** unit, component, pgTAP and end-to-end. The fake Supabase server stores the new columns.
- **Out of scope:**
  - slotted (classical) headstocks;
  - tuner types;
  - bridge sizes other than the type's footprint;
  - tracing a bridge.
