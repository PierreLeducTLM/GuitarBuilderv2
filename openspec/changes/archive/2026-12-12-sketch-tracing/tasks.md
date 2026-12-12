## 1. Geometry

- [x] 1.1 Add the tracer to `@gb/geometry`: `inkMask`, `dilate`, `traceOutlinePoints`, `fitOutline` and `traceSketch`, with a test helper that draws sketches. Verify unit tests: the exact outlines of the three shapes, drawn sketches of the three shapes within 2 mm, a half outline, a thick line, a gap in the line with a dark table edge, a photo upside down, scaling by the body length, and each failure

## 2. Database

- [x] 2.1 Write the migration that lets `body_shape` be `traced`. Verify pgTAP tests: a traced design is stored, and another unknown shape is still refused

## 3. Designer

- [x] 3.1 Add the "Traced" shape to the app: the shape type, the row check, the library card, the bar and the "Body shape" select (listed only for a traced design), in English and French. Verify component tests for the select, leaving a traced shape, and the card
- [x] 3.2 Add the photo loader (file to grey image, long side at most 1200 px) and the "Trace a Sketch" dialog: choosing, marking with pointer and keys, the body length, tracing, the result over the photo, the warning and the failures. Verify component tests for every scenario of "Choosing a Photo", "Marking the Ends", "Trace Result", "Trace Failures" and "Tracing Localization", with the loader and the tracer replaced by test doubles where a canvas is needed
- [x] 3.3 Wire "Trace from photo" into the Body group and "Use this outline" into the designer as an unsaved change. Verify component tests for "Trace Action" and "Using a Trace"
- [x] 3.4 Let the fake Supabase server accept the traced shape. Write end-to-end tests with a drawn sketch: trace, use and save, a failure, cancel, the administrator view, French, and the phone layout; and check that no request carries the photo

## 4. Integration

- [x] 4.1 Update `README.md` (the Designs section: tracing a sketch)
- [x] 4.2 Run `pnpm check`, `pnpm test:db`, `pnpm build`, `pnpm test:e2e` and `openspec validate sketch-tracing --strict`. Verify all pass
