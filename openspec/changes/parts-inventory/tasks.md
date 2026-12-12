# Tasks

## 1. Database

- [ ] 1.1 Write the migration for `public.parts` (design decisions 1, 3 and 4): checks, index, `updated_at` trigger, owner policies with the panel check, column grants; the private `part-photos` bucket, `public.is_own_part_photo_path` and the three Storage policies (decision 2). Verify with `pnpm test:db`
- [ ] 1.2 Write `supabase/tests/database/19_parts_schema.test.sql`:
  - blank names, unknown codes, each range at its bounds and just outside, `NaN` and infinity;
  - species and panel on a non-wood category;
  - 9 photos, a repeated name, a name outside the pattern;
  - `updated_at` moving and `created_at` fixed.

  Verify it passes
- [ ] 1.3 Write `20_parts_access.test.sql`:
  - owner create, read, update and delete;
  - another user, an administrator and anonymous get nothing;
  - the owner and the timestamps are not writable;
  - linking another user's panel is refused, and deleting the panel clears the link;
  - the cascade with the user;
  - Storage upload, read and delete of `<part id>/<file>` by the owner only, a path outside the pattern refused, and the bucket private.

  Verify both files pass, and that the access file fails with the owner filter removed from one policy
- [ ] 1.4 Hand-write the table and `PART_PHOTOS_BUCKET` in `packages/db`. Verify `pnpm --filter @gb/db test` and `pnpm typecheck` pass

## 2. Catalogue and validation

- [ ] 2.1 Add `apps/web/src/lib/parts/catalog.ts` and `form.ts` (decisions 5 and 7): codes, limits, `validatePart`, row conversion and photo file names. Verify unit tests for every range at its bounds, each message, cleared dimensions, wood-only fields cleared on a non-wood category, and the file-name pattern
- [ ] 2.2 Add a test that reads the migration and fails when its category, species, bounds or media types differ from the catalogue. Verify it fails when one is edited

## 3. Navigation

- [ ] 3.1 Add Parts to `destinations`, `classifyPath`, the entry icons, the Tools page and both message catalogs (decision 8). Verify unit tests:
  - the Tools order Designs, Parts, Wood panels, Simulator;
  - `/parts` and `/parts/<id>` as sections, and `/parts/a/b` as unknown;
  - the Tools tab and the Parts sidebar entry active on `/parts/<id>`

## 4. Fake Supabase server

- [ ] 4.1 Extend `apps/web/e2e/fake-supabase.ts` with `parts` and the `part-photos` bucket (decision 9), seeding and failure switches. Verify the existing end-to-end suite still passes

## 5. Library

- [ ] 5.1 Build `/parts` with `loading.tsx`, the heading and count, the cards with their cover, the category filter, the empty state, "No parts in this category" and the load failure. Verify component tests for the card content, partial dimensions, the filter, and both themes' contrast. Verify end-to-end tests for the order, the empty state, the failure and an administrator seeing only their own parts
- [ ] 5.2 Build the "New Part" dialog. Verify end-to-end tests for a creation landing on the part page, the required fields, a double click creating one part, and a refused creation keeping the values

## 6. Part page

- [ ] 6.1 Build `/parts/[id]` with `loading.tsx` and the redirect for a missing or foreign part. Verify end-to-end tests for another user's part and a deleted part
- [ ] 6.2 Build the inputs, "Save" and the unsaved guard. Verify:
  - component tests for every message, the wood-only inputs and clearing them on a non-wood category;
  - end-to-end tests for saving, a disabled "Save", a refused save keeping the values, and "Keep editing" and "Discard"
- [ ] 6.3 Build the wood panel picker and summary. Verify an end-to-end test linking a panel, the summary with its target thickness, and the link cleared after the panel is deleted
- [ ] 6.4 Build the photos: upload, count, limits, gallery, lightbox, confirm and delete, signed links. Verify:
  - component tests for the limits and messages;
  - end-to-end tests for adding two photos and seeing them as cover and gallery, an upload failure, a ninth photo refused, a PDF refused, and deleting a photo removing its file
- [ ] 6.5 Build "Delete Part". Verify end-to-end tests for confirmed deletion removing the files, cancelling, and the failure message
- [ ] 6.6 Check the phone layout. Verify the parts end-to-end tests pass on the phone viewport, and that no control is hidden behind the bottom tab bar

## 7. Integration

- [ ] 7.1 Update `README.md` (the "Where things are" table, the Tools row of "Navigation and URLs", a "Parts" section with the bucket, the signed links and the orphan cleanup). Verify every path written there exists
- [ ] 7.2 Run `pnpm check`, `pnpm test:db`, `pnpm build` and `pnpm test:e2e`, and `openspec validate parts-inventory --strict`. Verify all pass

## Workflow follow-up

- Archive the change with `/opsx:archive`, then propose step 4, woods on the model.
