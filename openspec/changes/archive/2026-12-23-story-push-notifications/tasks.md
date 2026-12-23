## 1. Database

- [x] 1.1 Tables, functions and trigger; pgTAP tests for access, limits, revocation and what is announced; types

## 2. Server

- [x] 2.1 Push configuration, message and sending; unit tests, including decrypting a sent message
- [x] 2.2 `POST /builds/<id>/announce`, reached only with a session; tests

## 3. Story page

- [x] 3.1 Worker shows pushes; subscribing and unsubscribing; page notifications as the fallback; tests
- [x] 3.2 Refresh on coming back; tests
- [x] 3.3 iPhone instructions and the story's manifest; tests

## 4. Owner's app

- [x] 4.1 Ask for the announcement after a completed step is saved; tests

## 5. Verification

- [x] 5.1 README and `.env.example`; `pnpm check`, `pnpm test:db`, `pnpm test:e2e`; a real browser and server against a local Supabase stack
