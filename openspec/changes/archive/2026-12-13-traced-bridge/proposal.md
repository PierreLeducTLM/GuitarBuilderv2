## Why

Luthiers build with their own bridge designs, and the designer offers only three generic bridges (Belly, Rectangle, Pyramid) of a fixed size. A luthier wants the design to show the bridge they will actually glue on: in the plan, on the 3D model and on the printed body template.

## What Changes

- "Trace bridge from photo" in the Bridge group opens "Trace a Bridge", the trace dialog in a bridge mode. The owner photographs a drawing or a template of the bridge from above, marks the middle of its front edge (the neck side) and of its back edge, and enters the bridge's width. The fixed line finding of the body and headstock tracers follows the outline, mirrored about the centreline.
- "Use this bridge" sets the bridge shape to "Traced", with the outline and the traced width and depth, unsaved until "Save". The Bridge group then shows the traced size. Choosing another bridge shape asks first, as it drops the outline.
- A traced bridge is drawn at its size: its foremost point 10 mm nearer the neck than the scale line, like every bridge. The plan, the 3D model, the printed body template, the bridge's wood size and the warnings all use it.
- A new warning, "The saddle is not on the bridge", when an end of the saddle line is outside the bridge.
- The server stores the outline (`guitar_designs.bridge_outline`) and refuses one that is malformed, out of range, or present without the traced shape (and the reverse).

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `sketch-tracing`: new requirements Tracing a Bridge and Bridge Tracing Algorithm.
- `guitar-design`: the Bridge group lists "Traced" for a traced bridge; new requirements Traced Bridge and Traced Bridge Storage; Design Warnings gains "The saddle is not on the bridge".

## Impact

- `packages/geometry`: `traceBridge`, the `BridgeOutline` type and its check, the traced bridge in `bridgeRect`, `bridgeOutline` (the polygon), the plan, the templates, the model, the wood need and the warnings.
- `supabase/migrations`: `bridge_outline` and the `traced` bridge shape, with pgTAP tests; `packages/db` types.
- `apps/web`: the trace dialog's bridge mode, the Bridge group, the plan, the print template, the 3D bridge, the row mapping, the fake Supabase server, English and French messages.
- Unit, component and end-to-end tests, a review capture, `README.md`.
