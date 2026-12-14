## Context

`headstockSide` drew a traced headstock from the nut's end straight to the outline's first point, at the traced width. The trace's first row is 0.5 % of the length above the nut, so that point carries the photo's own nut width.

## Goals / Non-Goals

**Goals:** a traced headstock always starts at the nut width, without a step. **Non-Goals:** re-tracing, changing stored outlines, the built-in shapes (already at the nut width).

## Decisions

- **Fit at draw time.** The offset `halfNut − x₀·half` (x₀ the first point's fraction) is added to every point, times `max(0, 1 − u/25)`. Doing it when drawing keeps the stored outline as traced, and a later nut width change refits it.
- **25 mm.** The fade uses `HEADSTOCK_FLARE`, where the built-in paddle reaches its full width: the traced shape above it stays as traced.

## Risks / Trade-offs

- An outline whose first point is far above the nut (none from the tracer) is pulled towards the nut width there. That is the intent: the headstock starts at the nut.
