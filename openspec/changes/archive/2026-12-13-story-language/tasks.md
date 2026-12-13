## 1. Database

- [x] 1.1 Migration: `builds.share_locale` (default French, check, column grants) and `get_story_locale(token)`
- [x] 1.2 pgTAP test: default, owner-only update, anonymous read through the token only; generated types

## 2. App

- [x] 2.1 `src/lib/story/locale.ts`: cookie name, language choice, reading the build's language; unit tests
- [x] 2.2 Sharing: read and save the story language; Share dialog "Story language" control; unit tests; messages en/fr
- [x] 2.3 Story and viewer pages wrapped in the story language; Story Not Found and loading follow it
- [x] 2.4 EN/FR switch in the story header with its own cookie

## 3. Verification

- [x] 3.1 Fake Supabase server; end-to-end tests: default French, owner choosing English, visitor switch
- [x] 3.2 `pnpm check`, `pnpm test:db`, story end-to-end tests, review capture
