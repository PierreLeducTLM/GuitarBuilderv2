# Tasks

## 1. Database

- [x] 1.1 Migration: `build_summaries` with its policies, shape check and deletion with the build. Verify with pgTAP: owner writes and reads, administrator reads only, other users and anonymous visitors get nothing, malformed or oversized cards are refused
- [x] 1.2 `claim_ai_request` with its daily count. Verify with pgTAP: the 20th request passes, the 21st is refused, the next day passes, a build of another user is refused, and clients cannot read or change the count
- [x] 1.3 pgTAP test that `get_build_story` returns no part of a summary; types in `packages/db`

## 2. Figures

- [x] 2.1 Semitone gap and ring time in `packages/dsp`; verify with the spec's worked examples
- [x] 2.2 Possible cards of a build, from its steps, design, parts and panel, formatted per language; verify each card's conditions and values with unit tests, including a build with no design, no panel, older measurements and hidden steps

## 3. Writing

- [x] 3.1 Gemini client and configuration on the server; verify with unit tests that a missing key, a refusal, an error and a timeout each give their message, and that the key never reaches the browser bundle
- [x] 3.2 Prompt and answer check; verify with unit tests: what is and is not sent, a digit outside braces, an unknown name or card, the second attempt, and both languages
- [x] 3.3 Server route that checks the owner, claims the request, writes and stores; verify with tests for another user, an administrator, the limit, and a failure that keeps the previous summary

## 4. Pictures

- [x] 4.1 Card layout with the app's tokens and fonts, and one drawing per kind of card; verify by looking at every kind in English and French with the longest allowed texts
- [x] 4.2 Picture route of 1080 × 1350 pixels; verify its size and its access rules with tests

## 5. Page

- [x] 5.1 Technical summary section on the Overview; verify its states with component tests
- [x] 5.2 Summary page: language, notice, writing, replacing, too little data and errors; verify with component tests
- [x] 5.3 Editing, moving and removing cards, the workshop name and the post text; verify with component tests, including a failed save
- [x] 5.4 Saving and sharing the pictures; verify with component tests

## 6. Integration

- [x] 6.1 Fake Gemini in the end-to-end tests: write, edit, reload and download on a desktop and a phone (`pnpm test:e2e`)
- [ ] 6.2 Write summaries of a real build in both languages with a real key and read them against the spec; needs the owner's key
- [x] 6.3 Document the variables in `.env.example`, look at the page in both themes and languages, and run `pnpm check`
- [x] 6.4 Ask an overloaded AI service again within the time limit, and say so when it stays overloaded; verify with unit, route and end-to-end tests
