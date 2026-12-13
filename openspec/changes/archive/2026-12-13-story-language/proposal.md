## Why

The build story's labels (headings, progress, dates, buttons) follow the language stored in the visitor's browser and fall back to English. The luthier's clients are mostly French-speaking, so a first-time visitor usually sees English. The luthier wants to choose the story's language, and visitors to be able to switch between English and French. Only the labels change: the luthier's notes are written once and are not translated.

## What Changes

- Each build has a story language, English or French. It is French by default, including for builds already shared.
- The share dialog offers "Story language" (English, Français), whether sharing is on or off, so the owner chooses it when turning sharing on.
- The story and its 3D viewer show their labels in the story language. The story header has an EN/FR switch: a visitor's choice is remembered in their browser for every story, wins over the story language, and leaves the app's own language alone.
- **BREAKING (behaviour):** the story no longer follows the app language stored in the visitor's browser.

## Capabilities

### New Capabilities

None.

### Modified Capabilities

- `build-story-sharing`: Sharing Localization changes; Story Language and Story Language Switch are added.

## Impact

- Database: `builds.share_locale` (column grants like `share_design`) and `get_story_locale(token)` for anonymous visitors; pgTAP test; generated types.
- App: `src/lib/story/locale.ts`, `src/lib/builds/sharing.ts`, `ShareDialog`, the story and viewer pages (a nested next-intl provider), `LanguageSwitcher` (a cookie of its own for stories), messages en/fr.
- Tests: unit tests, the fake Supabase server, end-to-end tests of the story's language.
