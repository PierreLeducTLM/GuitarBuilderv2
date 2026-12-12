## 1. Geometry

- [ ] 1.1 Add `WOOD_SLOTS`, the thickness constants, `woodRequirements(design, slot, pieces)` and `checkFit(need, part)` to `@gb/geometry`. Verify unit tests against the Orchestra scenario of "Wood Needs" and every scenario of "Fit Check", including one-piece sides and exact comparison

## 2. Database

- [ ] 2.1 Write the migration: seven `<slot>_part_id` columns on `guitar_designs` referencing `parts` with `on delete set null`, the column grants, the `check_design_woods` trigger and the `clear_moved_part` trigger on `parts`. Verify pgTAP tests for the columns, the grants, another user's part, a wrong category, a deleted part, a part moved to another category, and a design write by its owner with their own parts
- [ ] 2.2 Update `@gb/db` types. Verify `pnpm check`

## 3. Finish

- [ ] 3.1 Add the cedar, maple, koa and walnut wood tokens to `@gb/ui`. Verify the finish token tests list them
- [ ] 3.2 Add `model3d/woods.ts`: species to finish, slot to meshes, and the cached materials per slot, species and pieces; add `setWoods` to the stage and a `woods` prop to the viewer. Verify unit tests for the mapping, for a default choice that keeps the default material, for bookmatching per pieces, and for the cache

## 4. Designer

- [ ] 4.1 Load the owner's wood parts on the designer page, and the seven columns with the design. Verify the read-only page loads no parts
- [ ] 4.2 Build the Woods group with the choices, the need, the fit result and the part link, wired into dirty, discard, Save and Duplicate. Verify component tests for every scenario of "Woods Section", "Wood Needs" (as shown), "Fit Check" and "Woods Localization"
- [ ] 4.3 Extend the fake Supabase server with the new columns and rules. Verify the existing end-to-end suite still passes
- [ ] 4.4 Write end-to-end tests: choosing and saving a wood, unsaved and discard, duplicate, a part deleted and a part moved emptying the slot, the administrator view, the 3D view drawing with a chosen wood, and the phone layout

## 5. Integration

- [ ] 5.1 Capture the default look with the capture script and check that it matches the references. Capture the new species on an Orchestra for the PR
- [ ] 5.2 Update `README.md` (the Designs section: woods, needs and the triggers)
- [ ] 5.3 Run `pnpm check`, `pnpm test:db`, `pnpm build`, `pnpm test:e2e` and `openspec validate design-woods --strict`. Verify all pass
