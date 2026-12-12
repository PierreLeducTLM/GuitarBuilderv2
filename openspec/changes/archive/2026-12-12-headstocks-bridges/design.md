# Design

## Context

This is step 6 of the designer roadmap (`openspec/changes/archive/2026-12-12-guitar-design-core/design.md`): "More headstocks and bridges, including a headstock from a sketch".

What exists:
- **The headstock.** `guitar-design` draws a paddle: nut width at the nut, widening to the headstock width 25 mm above it, square at the headstock length. The 3D model lays the same outline on a face tilted back 14°, with three tuners per side, 13 mm in from the edge.
- **The bridge.** The plan draws a rectangle, 152 × 35 mm for a steel-string design and 186 × 28 mm for a classical. Its front edge is 10 mm before the scale line. The 3D model (steel-string only) builds an ebony belly bridge on that footprint: corners rounded 8 mm, wings sloping down beyond 38 mm from the centreline.
- **Tracing** (`sketch-tracing`). A fixed algorithm finds the ink line through two marks, measures it with rows and rays, and fits the body's outline model. The dialog shows the result over the photo before anything changes.

The owner is not available for this change, so the decisions that would normally be theirs are listed under "Decided without the owner".

## Goals / Non-Goals

**Goals:**
- A few common headstock and bridge shapes, chosen in the designer and stored with the design.
- A headstock traced from a sketch, with the same flow and checks as a traced body.
- Existing designs look exactly as before.

**Non-Goals:**
- Slotted headstocks, tuner models, bridge sizes, bracing.
- Tracing anything other than a body or a headstock.

## Decisions

### 1. Shapes are named, dimensions stay the inputs

The headstock keeps its length and width inputs, and the bridge keeps its type's footprint. A shape only changes the outline:
- **Paddle**: unchanged.
- **Tapered**: from the nut width, widening to 86 % of the headstock width (never less than the nut width) 25 mm above the nut, then straight to the full width at the square end.
- **Crowned**: the paddle up to 10 mm short of the length, then a circular arc through both corners up to the full length on the centreline.

The width and length keep their ranges and rules, so validation, warnings and readouts are unchanged. A bridge shape keeps the footprint, so the saddle, the pins and the readouts do not move.

### 2. A traced headstock is stored as a normalised half outline

A body trace fits an existing eight-constant model. A headstock has no such model: tips are square, crowned, pointed or notched. A traced headstock is therefore stored as its own half outline:
- the points run from beside the nut round to the middle of the tip;
- x is a fraction of half the headstock width and u a fraction of the headstock length, each from 0 to 1;
- there are from 2 to 64 points;
- the outline is joined to the nut's ends, and mirrored.

Because it is normalised, the width and length inputs still scale a traced headstock. A first attempt stored 20 half widths at fixed stations. It could not hold a crowned or pointed tip: within the last station the width falls from the full width to nothing.

### 3. The headstock tracer reuses the body tracer's line finding

`traceHeadstock` shares the ink, gap-closing and connected-line steps with `traceSketch`. The marks are the middle of the nut and the tip. Then:
- the line is measured by 200 rows from the nut to 85 % of the length; each reading is corrected for the slope of the line, so a slanted flare is not read too wide;
- from 70 % of the length, rays measure the tip, where rows would run along the line;
- the width is twice the widest row reading, because a ray across a corner overshoots;
- the half outline is simplified (Douglas–Peucker) to the fewest points within 0.25 mm, at most 64, and normalised;
- the largest gap shown is the distance from the trace to the stored outline.

A half outline is mirrored as for a body.

### 4. Storage and the server

`guitar_designs` gains three columns:
- `headstock_shape`: text, default `paddle`, one of the four shapes;
- `headstock_outline`: jsonb, null unless the shape is `traced`. A check function validates it: 2 to 64 pairs of numbers from 0 to 1. A second check requires the outline exactly when the shape is `traced`;
- `bridge_shape`: text, one of the three shapes. Existing rows are backfilled with `belly` for steel-string designs and `rectangle` for classical ones. The column default is `belly`; the app always sends the shape.

Duplicate copies all three.

### 5. The 3D bridge

- **Belly**: unchanged, so the approved look stays.
- **Rectangle**: a flat block, corners rounded 3 mm.
- **Pyramid**: the rectangle, with each end sloping down over its last 16 mm to 40 % of the height.

## Decided without the owner

- **The shapes offered:**
  - headstocks: paddle, tapered and crowned;
  - bridges: belly, rectangle and pyramid;
  - defaults: a belly bridge on steel-string designs and a rectangle on classical ones, matching how designs already look.
- **Leaving a traced headstock asks first.** "Replace the traced headstock?" warns that the traced outline is removed; the width and length are kept.
- **A headstock trace sets the width and the length**, like a body trace sets the body values. The nut width is not traced, because the neck sets it.
- **The headstock dialog reuses the body dialog.** It has its own title, prompts, mark names, length field, result and failure wording.
- **Exact numbers:**
  - taper start: 86 %;
  - crown rise: 10 mm;
  - pyramid ramp: 16 mm, down to 40 %;
  - rectangle and pyramid corners: 3 mm;
  - outline tolerance: 0.25 mm, at most 64 points.

## Risks / Trade-offs

- **[A headstock sketch with tuners drawn outside the edge]** The tuner buttons join the outline and widen it. → The hint asks for the outline only, and the result is shown before use.
- **[A traced outline that self-intersects (a deep notch read badly)]** The plan and the model draw it as traced. → It is visible in the result and can be traced again or replaced by a built-in shape.
