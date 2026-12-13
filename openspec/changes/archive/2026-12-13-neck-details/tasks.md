## 1. Database

- [x] 1.1 Add the seven `guitar_designs` columns with their checks, defaults and grants in a migration; update the database types. Verify pgTAP tests

## 2. Geometry

- [x] 2.1 Add the heel and volute settings to `Design` with their limits, and shape the model's neck from them. Verify unit tests against the spec's scenarios

## 3. Web app

- [x] 3.1 Read and write the columns as `NeckDetails`, with defaults, the dirty check, saving and "Duplicate". Verify unit tests
- [x] 3.2 Add the inputs to the Neck and Headstock groups, with validation, read-only and French. Verify component tests
- [x] 3.3 Show the heel, volute and veneers in the 3D view. Verify unit tests

## 4. End-to-end and docs

- [x] 4.1 Support the columns in the fake Supabase server; write end-to-end tests; capture a review image
- [x] 4.2 Update `README.md`, run `pnpm check`, `pnpm test:db`, `pnpm test:e2e` and `openspec validate neck-details --strict`. Verify all pass
