## 1. Geometry and database

- [x] 1.1 Add `BridgeOutline`, its check, the "traced" bridge shape, `traceBridge`, the traced `bridgeRect`, `bridgeOutline`, the plan, template, model, wood need and the saddle warning to `@gb/geometry`, with tests on drawn bridges
- [x] 1.2 Add the migration for `bridge_outline` and the traced shape, pgTAP tests, and the database types

## 2. Designer

- [x] 2.1 Add the bridge mode of the trace dialog, the Bridge group's action, traced size and leave dialog, the row mapping and the fake Supabase server, with English and French. Verify component tests
- [x] 2.2 Draw the traced bridge in the plan, the print template and the 3D model

## 3. End-to-end and docs

- [x] 3.1 Write end-to-end tests and a review capture
- [x] 3.2 Update `README.md`, run `pnpm check`, `pnpm test:db`, `pnpm test:e2e` and `openspec validate traced-bridge --strict`. Verify all pass
