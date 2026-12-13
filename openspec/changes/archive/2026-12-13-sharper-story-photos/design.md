## Context

`shootGuitar` renders the five views on a stage outside the page at a fixed 720 × 960 pixels, pixel ratio 1.

## Goals / Non-Goals

**Goals:** photos that stay sharp when opened full size and zoomed, on every screen.

**Non-Goals:** zoom controls in the lightbox; a different photo shape.

## Decisions

1. **Size from the screen.** Height = the screen's longer side × the device pixel ratio (at least 1), so a full-screen photo has at least one image pixel per device pixel. A phone of 844 points at 3× gets 1899 × 2532; a 1080p desktop 1440 × 1920.
2. **Bounds.** At least 1600 pixels tall, so a pinch-zoom still has detail on a small screen; at most 2880, and never more than the GPU's largest renderbuffer or viewport, to keep memory and render time in check (about 25 MB of drawing buffer at the maximum).
3. **Still PNG.** The transparent background stays, so the photos sit on the page's own colour in both themes.

## Risks / Trade-offs

- Rendering and encoding take longer (about a second more on a phone). "Preparing the photos…" already covers it.
