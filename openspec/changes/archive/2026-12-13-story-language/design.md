## Context

next-intl runs without locale-prefixed URLs: `src/i18n/request.ts` reads the language from the `gb-locale` cookie for every request, and the root layout provides it to client components. Every story component is a client component except the loading screen and Story Not Found. Sharing settings live on `builds` behind column grants (`share_design`), and anonymous visitors reach a shared build only through security-definer functions taking the token.

## Goals / Non-Goals

**Goals:** the owner chooses the story's label language; visitors can switch; already-shared builds show French.

**Non-Goals:** translating the owner's notes, step names written by the owner, or the build name; changing the app's own language from a story.

## Decisions

1. **`builds.share_locale text not null default 'fr'`, checked `in ('en','fr')`.** The default applies to existing rows, so builds shared before show French. Select and update are granted on the column to `authenticated`; the builds update policy already limits updates to the owner (not administrators). Alternative: a nullable column falling back to French at read time, rejected as two sources of truth.
2. **`get_story_locale(p_token)` answers only the language.** Security definer, granted to `anon` and `authenticated`, null unless sharing is on. Kept apart from `get_build_story` so the live refresh's payload and parser do not change.
3. **A nested `NextIntlClientProvider` on the story routes.** `StoryIntl` (server) resolves the language: the visitor's story cookie `gb-story-locale`, else the build's story language, else the app language (only for Story Not Found and loading, where no build is known). It loads that language's messages and wraps the page in a provider and an element with `lang`. Time zone and formats are inherited. Story Not Found becomes a client component so it reads the nested provider. Alternative: resolving the build's language in the proxy, rejected for a database call on every request.
4. **The visitor switch reuses `LanguageSwitcher` with another cookie.** A `cookie` prop selects `gb-story-locale`; `router.refresh()` re-renders the page in the new language. The app's `gb-locale` is untouched.
5. **Share dialog control.** A `SegmentedControl` labelled "Story language" with English and Français, shown once the settings load, saved on change with a toast on failure ("Failed to update the story language"), the previous value kept.

## Risks / Trade-offs

- The root `<html lang>` still carries the app language on stories; the wrapping element's `lang` covers the story's content.
- One more small query per story load.
