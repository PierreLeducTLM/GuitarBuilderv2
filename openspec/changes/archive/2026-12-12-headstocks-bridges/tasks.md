## 1. Geometry

- [x] 1.1 Add the headstock shapes (paddle, tapered, crowned, traced), `headstockHalfWidth`, the outline check, the bridge shapes and their defaults to `@gb/geometry`, and use them in the plan and the model. Verify unit tests for every shape, the defaults, the tuners and the bridge in the plan and the model
- [x] 1.2 Add `traceHeadstock`, sharing the body tracer's line finding. Verify unit tests on drawn paddle, tapered and crowned headstocks within 1 mm, a half outline, a thick pen, scaling and each failure

## 2. Database

- [x] 2.1 Write the migration: `headstock_shape`, `headstock_outline` and `bridge_shape`, the checks and the backfill; update the `@gb/db` types. Verify pgTAP tests: the defaults and backfill, each shape stored, an unknown shape refused, an invalid outline refused, and an outline without the traced shape (and the reverse) refused

## 3. Designer

- [x] 3.1 Read, save and duplicate the shapes; add the "Headstock shape" and "Bridge shape" selects, with the confirmation when leaving a traced headstock, in English and French. Verify component tests for the selects, the confirmation and saving
- [x] 3.2 Draw the shapes in the plan and build the 3D bridge of each shape. Verify component and geometry tests
- [x] 3.3 Add the trace dialog's headstock mode and "Trace headstock from photo". Verify component tests for the mode's wording, using the result and its failures
- [x] 3.4 Let the fake Supabase server store the new columns. Write end-to-end tests: choosing and saving shapes, tracing a headstock and saving it, French, and the phone layout

## 4. Integration

- [x] 4.1 Update `README.md` (the Designs section: headstock and bridge shapes)
- [x] 4.2 Run `pnpm check`, `pnpm test:db`, `pnpm build`, `pnpm test:e2e` and `openspec validate headstocks-bridges --strict`. Verify all pass
