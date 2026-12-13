## 1. Database

- [x] 1.1 Write the migration: `parts.motif` with `part_motif_is_valid` and the clearing trigger, the `rosette_part_id` and `pickguard_part_id` slots, the three pickguard position columns with their ranges, the slot checks extended, and the grants. Verify pgTAP tests for each rule
- [x] 1.2 Update the `@gb/db` types and the client's column lists. Verify `pnpm check`

## 2. Geometry

- [x] 2.1 Add the rosette scale and the pickguard placement (smoothing, scale, centroid, offsets, rotation, photo UVs) to `@gb/geometry`. Verify unit tests against hand-worked values
- [x] 2.2 Let `guitarModel` take a trim, and add `trimWarnings`. Verify unit tests for each warning and for an unchanged model without trim

## 3. Preparing a photo

- [x] 3.1 Build the "Prepare for the 3D model" dialog for Rosette and Pickguard parts, with marks, keyboard support, validation, "Save" and "Remove", in English and French. Verify component tests
- [x] 3.2 Show the dialog and the "Prepared for the 3D model" state on the part page for the owner. Verify component tests
- [x] 3.3 Ask for the neck side of the photo, store it (a new migration, the marks' rule accepting an optional side) and turn the photo on the model by it. Verify pgTAP, unit and component tests

## 4. Designer

- [x] 4.1 List the owner's Rosette and Pickguard parts with their marks and a signed photo link. Verify unit tests, the administrator included
- [x] 4.2 Add the "Rosette and pickguard" group, the pickguard position inputs, saving, unsaved changes and "Duplicate", and the trim warnings, in English and French. Verify component tests
- [x] 4.3 Show the rosette ring and the pickguard with their photos in the 3D view, with the default while loading or on failure. Verify unit tests with a fake loader

## 5. End-to-end and docs

- [x] 5.1 Support the new columns in the fake Supabase server and write end-to-end tests: preparing both parts, choosing them, the model's pixels, the position, a warning, the server rules and the administrator. Capture a look screenshot for review
- [x] 5.2 Update `README.md`
- [x] 5.3 Run `pnpm check`, `pnpm test:db`, `pnpm test:e2e` and `openspec validate design-trim --strict`. Verify all pass
