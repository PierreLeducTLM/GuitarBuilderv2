## 1. Database and server

- [x] 1.1 Add `builds.share_design`, its grants and `get_story_guitar`, with pgTAP tests and the database types
- [x] 1.2 Add the server loader that maps the guitar and signs its part photos with the server-only key, with unit tests, and the fake Supabase server

## 2. App

- [x] 2.1 Add the "Show the guitar" switch to the share dialog, with English and French. Verify component tests
- [x] 2.2 Add "The Guitar" section to the story, with the photo renderer and the lightbox, with English and French. Verify component tests
- [x] 2.3 Add the standalone viewer page `/story/<token>/guitar`

## 3. End-to-end and docs

- [x] 3.1 Write end-to-end tests and a review capture
- [x] 3.2 Update `README.md` and `.env.example`, run `pnpm check`, `pnpm test:db`, `pnpm test:e2e` and `openspec validate story-guitar --strict`. Verify all pass
