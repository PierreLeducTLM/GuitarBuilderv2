## 1. Database

- [x] 1.1 Add `guitar_designs.no_pickguard` with its check and grants in a migration; update the database types. Verify pgTAP tests

## 2. Model

- [x] 2.1 Give `guitarModel` a `noPickguard` choice with an empty pickguard. Verify unit tests

## 3. Web app

- [x] 3.1 Read and write `no_pickguard` with the design's trim; offer "None" in the Pickguard choice; pass it to the 3D view, read-only included; English and French. Verify unit and component tests
- [x] 3.2 Support the column in the fake Supabase server and add end-to-end tests. Verify they pass

## 4. Finish

- [x] 4.1 Update `README.md`, run `pnpm check`, `pnpm test:db`, `pnpm test:e2e` and `openspec validate no-pickguard --strict`. Verify all pass
