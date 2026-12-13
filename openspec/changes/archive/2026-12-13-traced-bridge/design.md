## Context

The body tracer (`traceOutlinePoints`) and the headstock tracer (`traceHeadstock`) share a line finder in `packages/geometry/src/trace.ts`: an ink mask, the ink line through the marks, and scans (rows or rays) that keep the outermost crossing of that line. A traced headstock stores its half outline as fractions of its width and length in `headstock_outline`, checked by a SQL function. The bridge today is a footprint of a fixed size per guitar type (`BRIDGE_SIZE`), its front edge 10 mm nearer the neck than the scale line (`bridgeRect`), drawn as a rounded rectangle in the plan, the print template and the 3D model.

## Goals / Non-Goals

**Goals:** the owner's own bridge outline, traced from a photo, at its real size, everywhere the bridge appears; stored and checked by the server.

**Non-Goals:** clicking points by hand; importing SVG or DXF; an asymmetric bridge (the outline is mirrored); a traced bridge's height profile (the 3D bridge keeps the belly bridge's sloping wings); moving the saddle or pins with the outline.

## Decisions

1. **Marks on the centreline, the width as the scale.** A bridge is wide and shallow, and its symmetry axis is the guitar's centreline. The owner marks the middle of the front edge (neck side, mark 1) and of the back edge (mark 2), which gives the axis and which side is the neck. The scale is the width the owner types (100 to 220 mm, the generic width of the guitar type by default): the widest point of the trace is that width, so the depth follows from the photo.
2. **Rays from the middle.** A bridge outline is star-shaped about the middle of its two marks. Rays from that point, every 0.25° from straight towards the neck to straight towards the tail, on each side, keep the outermost crossing of the ink line. Rows across the centreline (the headstock's method) would run along the long front and back edges. A side counts when at least 90 % of its rays between 5° and 175° find the line; one side alone is a half outline, mirrored.
3. **The middle of the line.** The line's width is measured across it: each ray's run times the sine of the angle between the ray and the traced outline there, the median over all rays. Each point is moved inwards along its ray by half that width over that sine (at most 4 times the half width).
4. **What is stored.** The half outline from the front middle round the end to the back middle, simplified to the fewest points within 0.15 mm of the trace (at most 96), as fractions: x of half the width, u of the depth from the outline's foremost point. The first and last points are on the centreline. The width and the depth (each rounded to 0.1 mm) are stored with it: `bridge_outline = {"width": 152, "depth": 35, "points": [[0, 0], …, [0, 1]]}`. A trace deeper than 80 mm or shallower than 15 mm fails.
5. **Placement.** The outline's foremost point is 10 mm nearer the neck than the scale line, as the generic footprint's front edge is. `bridgeRect` returns the traced bounding box, so the readouts, the warnings that use the bridge's edges, the bridge wood's size and the 3D framing follow without change.
6. **Drawing.** `bridgeOutline(design)` returns the closed polygon of a traced bridge (null for the others). The plan and the print template draw it as a path in place of the rounded rectangle; the 3D model extrudes it like the belly bridge, wings sloping down beyond 38 mm from the centreline.
7. **Saddle warning.** "The saddle is not on the bridge" holds when either end of the saddle line is outside the bridge's outline (polygon for a traced bridge, footprint otherwise). The generic footprints always hold the saddle, so only a traced bridge can raise it.
8. **Leaving a traced bridge** asks "Replace the traced bridge?" like the headstock, and clears the outline.

## Risks / Trade-offs

- A photo of a real dark bridge has an ink band only along its edge; the band's middle lies inside the edge, so a photographed bridge comes out a little small (about half the band's width). The hint asks for a drawing or a template, as for the headstock.
- A bridge whose wings sweep towards the neck has its foremost point at the wing tips, which places its middle further back. Rare on flat-tops; noted in the README.
