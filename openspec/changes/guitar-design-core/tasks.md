# Tasks

## 1. Geometry package (`packages/geometry`)

- [ ] 1.1 Create `@gb/geometry` on the model of `packages/dsp` (package.json, strict tsconfig, Vitest, Stryker config, no DOM types) and add it to the workspace. Verify `pnpm --filter @gb/geometry typecheck` and `pnpm --filter @gb/geometry test` run
- [ ] 1.2 Implement `BODY_SHAPES`, `TYPE_DEFAULTS` and `LIMITS` (design decisions 1 and 4). Verify unit tests against the spec's Built-in Body Shapes, Guitar Type Defaults and Body Outline Curve scenarios, value by value
- [ ] 1.3 Implement `outlineSpans`, `outlinePath`, `outlineArea` and `sideLength` (decisions 2 and 3). Verify unit tests:
  - the control points of the four spans for the Orchestra defaults;
  - widths 286, 238 and 381 at 95, 188 and 352, and the lower bout at 400 leaving the other two unchanged;
  - areas 1393.4, 1440.1, 1590.4 and 1479.3 cm², and side lengths 733.1, 749.1, 774.2 and 762.4 mm;
  - the area against a fine polygon of the same curve;
  - a property test over random valid designs: no point wider than a bout or narrower than the waist
- [ ] 1.4 Implement `fretDistance`, `scaleLinePosition`, `saddleLine`, `fretboard`, `bridgeRect` and `headstock`. Verify unit tests on the Fret Positions, Saddle Position, Fretboard Geometry and Generic Bridge and Headstock scenarios (36.48 … 433.09, 322.60 and 357.80, 325.0, 287.4, 289.5, the saddle line ends, 58.4, 109.1, 92.2, the bridge and paddle coordinates)
- [ ] 1.5 Implement `readouts`, `warnings` and `validateDesign`, including the proportional positions of Body Length Keeps Proportions. Verify unit tests:
  - the three default readout scenarios;
  - each of the four warnings on its scenario's values, and none at the defaults;
  - every range at its two bounds and just outside them;
  - each rule between fields;
  - positions 96.5, 191.1 and 357.7 for a body length of 500
- [ ] 1.6 Run `pnpm --filter @gb/geometry mutation` and add tests for surviving mutants in the formulas. Verify no mutant survives in `fretDistance`, `scaleLinePosition`, `outlineArea` and the limit comparisons

## 2. Database

- [ ] 2.1 Write the migration for `public.design_curve_is_valid`, `public.guitar_designs` (decision 4), its index and `updated_at` trigger, the RLS policies and column grants (decision 5). Write `supabase/tests/database/17_guitar_designs_schema.test.sql`:
  - blank names, each range at its bounds and just outside, `NaN` and infinity;
  - each rule between fields;
  - curve keys, list lengths and the 0.05 to 0.95 bounds;
  - `updated_at` moving and `created_at` fixed.

  Verify with `pnpm test:db` and, where Docker is available, `supabase test db`
- [ ] 2.2 Write `18_guitar_designs_access.test.sql`:
  - owner create, read, update and delete;
  - other users and anonymous get nothing;
  - an administrator reads but cannot insert for another user, update or delete;
  - the owner, the timestamps and `guitar_type` are not writable after creation;
  - the cascade with the user.

  Verify both files pass, and that the access file fails with the owner filter removed from one policy
- [ ] 2.3 Hand-write the table and the `DesignCurve` type in `packages/db/src/database.types.ts`. Verify `pnpm --filter @gb/db test` and `pnpm typecheck` pass
- [ ] 2.4 Add a test that reads the limits from `@gb/geometry` and the bounds in the migration and fails when they differ (decision 4). Verify it fails when one bound is edited

## 3. Navigation

- [ ] 3.1 Add Designs to `destinations`, `classifyPath`, the entry icons and both message catalogs (decision 8). Verify unit tests in `routes.test.ts`, `Sidebar.test.tsx`, `TabBar.test.tsx` and `ToolsScreen.test.tsx` for:
  - the Tools order Designs, Wood panels, Simulator;
  - `/designs` and `/designs/<id>` classified as sections, and `/designs/a/b` as unknown;
  - the Tools tab and the Designs sidebar entry active on `/designs/<id>`

## 4. Fake Supabase server

- [ ] 4.1 Extend `apps/web/e2e/fake-supabase.ts` with `guitar_designs`: list with owner filter and order, single by id, insert, update and delete returning, the same value checks as the migration through `validateDesign`, and seeding and failure switches under `/__test/*`. Verify the existing end-to-end suite still passes

## 5. Designs library

- [ ] 5.1 Build `/designs` as a Server Component reading the library (decision 6), with `loading.tsx`, the heading with its count, the cards with their outline thumbnail, the empty state and the load failure. Verify end-to-end tests for the order by last change, the card content of "OM #1", the empty state, "Failed to load designs" without the empty state, and an administrator seeing only their own designs
- [ ] 5.2 Build the "New Design" dialog: the three fields, the shape suggested by the guitar type, the required-field rules, "Creating...", the single submission and the failure message. Verify end-to-end tests for a successful creation landing on the designer with the Orchestra and steel-string defaults, each missing field, a double click creating one design, and a rejected creation keeping the entered values

## 6. Designer

- [ ] 6.1 Build `/designs/[id]` as a Server Component (decision 6) with `loading.tsx` and the redirect to `/designs` for a missing or unreadable design. Verify end-to-end tests for another user's design, a deleted design, and a signed-out visitor landing on the design after signing in
- [ ] 6.2 Build the five input groups with their units, ranges, messages and the rules between fields, the body join fret choice, and the proportional positions when the body length changes. Verify component tests for every message of the spec and end-to-end tests for an out-of-range value, a cleared field, the error clearing when fixed, and positions 96.5, 191.1 and 357.7
- [ ] 6.3 Build the plan drawing (decision 7): primitives from `@gb/geometry`, the SVG component, the dimension labels, the invalid-input marker and the text alternative. Verify:
  - unit tests on the primitives for the Orchestra defaults;
  - an end-to-end test that changing the scale length moves the saddle line;
  - an accessibility check of the name and description;
  - contrast of every stroke and label against its ground at WCAG AA in both themes, with `@gb/ui`'s contrast helper
- [ ] 6.4 Build the readouts, the warnings and the fret table. Verify end-to-end tests for the Orchestra default readouts, the fret table of a 650 mm scale, "The fretboard overlaps the soundhole" at a soundhole position of 140, and a French session showing "287,4 mm" and "Diapason"
- [ ] 6.5 Build "Save" and the unsaved-changes guard: enabled only when changed and valid, "Saving...", the two messages, the page bar marker, the "Discard changes?" dialog on the return control and the shell navigation, and the browser warning on reload. Verify end-to-end tests for saving a change, a disabled "Save" when nothing changed or an input is invalid, a rejected save keeping the values, "Keep editing" and "Discard", and record what the browser's Back button does
- [ ] 6.6 Build "Change Body Shape", "Rename", "Duplicate" and "Delete Design" with their dialogs and messages. Verify end-to-end tests for switching to Dreadnought keeping the scale length, renaming, a copy that changes independently, confirmed and cancelled deletion, and each failure message
- [ ] 6.7 Build the read-only designer for an administrator viewing another user's design. Verify an end-to-end test that the inputs are read-only and that "Save" and "More actions" are absent, and that a direct update request is refused by the fake server as the database refuses it
- [ ] 6.8 Lay the designer out for viewports under 1024 px: the plan above collapsible groups, the readouts and fret table below. Verify the designer end-to-end tests pass on the phone viewport, and that no control is hidden behind the bottom tab bar

## 7. Integration

- [ ] 7.1 Update `README.md` (the "Where things are" table, the Tools row of "Navigation and URLs", a short "Designs" section) and the Stack line of `CLAUDE.md` for `packages/geometry`. Verify every path and command written there exists and runs
- [ ] 7.2 Owner review: render the three built-in shapes at their defaults from the built app, in both themes, and list the defaults, the compensation values and the French labels (design.md, Risks). Apply the owner's corrections to the constants, the spec's worked examples and the tests. Verify the owner has approved the shapes and values
- [ ] 7.3 Run `pnpm check`, `pnpm test:db`, `pnpm build` and `pnpm test:e2e`, and `openspec validate guitar-design-core --strict`. Verify all pass

## Workflow follow-up

- Archive the change with `/opsx:archive` once the pull request is merged.
- Propose change 2, `guitar-3d-view`, starting with the look prototype described in design.md.
