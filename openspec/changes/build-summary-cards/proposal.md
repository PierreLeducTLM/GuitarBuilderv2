# Proposal

## Why

The owner wants a technical summary of a finished guitar, written by AI from what was recorded during the build, and gave a luthier's Facebook post as the model (2027-01-01). That post is a series of picture cards. Each card has one large figure from the build, a short title, two or three plain sentences, a box that puts the figure in context, and a drawing of the data. The technical record of each step (`step-technical-record`) now holds the source values, and nothing uses them yet.

## What Changes

- A build's Overview gains a "Technical summary" section. It opens a page where the owner has the cards written, in English or French, edits them and saves them as pictures to post.
- The summary has a cover, 3 to 7 figure cards and a closing card, plus a text to post with them.
- The app computes every figure and draws every drawing from the build's data. The AI chooses which figures make the best story, orders them and writes the words. It cannot write a number of its own: an answer that contains one is refused.
- A figure that was not recorded has no card.
- The cards use the app's own look, not the colours of the example.
- Nothing is published by the app. The summary is private to the owner, and administrators can read it.
- This is the app's first use of Google Gemini. The build's figures, notes and remarks are sent to Google when the owner asks for a summary; photos, the build's name and the owner's identity are not.

Out of scope: general target ranges such as "OM: about 198 Hz" (the app has no source for them; the owner can type their own in the box); the cross-dipole ratio as a computed card (the app does not identify that resonance; a value typed in a technical record can be used); photos on cards; showing the cards on the public story; posting to Facebook from the app; several summaries per build.

## Capabilities

### New Capabilities

- `build-summary-cards`: the technical summary of a build as picture cards: its figures, writing by AI, editing, pictures, storage, access and limits.

### Modified Capabilities

- `guitar-builds`: the Overview shows the Technical summary section, the summary page has its own URL, and deleting a build deletes its summary.

## Impact

- `supabase/migrations`: a table for the summaries and a daily count of AI requests, with policies and pgTAP tests.
- `packages/dsp`: the semitone gap and the ring time, as pure functions.
- `apps/web`: figures, AI request, summary page, card pictures, messages in `en` and `fr`, a fake AI service for end-to-end tests.
- New dependency: `@google/genai`, used on the server only.
- Operator: `GEMINI_API_KEY` and, optionally, `GEMINI_MODEL`. The key should belong to a Google project with billing, because Google may use and review what is sent with an unpaid key.
