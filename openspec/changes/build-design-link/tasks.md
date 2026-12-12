## 1. Geometry and database

- [x] 1.1 Add `bodyAcoustics` to `@gb/geometry`: air volume (outline area × mean depth) and sound hole area. Verify unit tests against the Orchestra defaults and a hand-computed box
- [x] 1.2 Write the migration: `builds.design_id` (on delete set null), the `builds_check_design` trigger and the update grant; update the `@gb/db` types. Verify pgTAP tests: linking an own design, refusing another user's design and an unknown one, an administrator refused, unlinking, and deleting the design emptying the link

## 2. Build

- [x] 2.1 Load the linked design with the build. Add the Design section with its figures, "Open in wood calculator", the type mismatch note, and for the owner "Choose design"/"Change" and "Unlink", in English and French. Verify component tests
- [x] 2.2 Let the fake Supabase server store and check `design_id`

## 3. Wood calculator

- [x] 3.1 Read `?design=<id>` on the server and start the calculator with the design's plate size and its note; "Reset to Defaults" and loading a panel remove the note. Verify component tests

## 4. End-to-end and docs

- [x] 4.1 Write end-to-end tests: linking, the figures, unlinking, the wood calculator, a deleted design, the administrator view, French and the phone layout
- [x] 4.2 Update `README.md`
- [x] 4.3 Run `pnpm check`, `pnpm test:db`, `pnpm build`, `pnpm test:e2e` and `openspec validate build-design-link --strict`. Verify all pass
