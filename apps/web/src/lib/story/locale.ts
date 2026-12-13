// The language of a story's labels (build-story-sharing: Sharing Localization, Story
// Language, Story Language Switch). Only the labels: the owner's notes are shown as written.
import { type AppLocale, isAppLocale, resolveLocale } from "@/i18n/config";
import { isUuid } from "@/lib/builds/validation";

/** Cookie holding the language a visitor chose on a story, for every story in this browser. */
export const STORY_LOCALE_COOKIE = "gb-story-locale";

/** A build's story language when the owner never chose one. */
export const DEFAULT_STORY_LOCALE: AppLocale = "fr";

/**
 * The language a story is shown in: the visitor's choice on a story, else the build's story
 * language, else (no build known: loading, Story Not Found) the app language.
 */
export function pickStoryLocale(
  visitor: string | null | undefined,
  build: string | null | undefined,
  app: string | null | undefined,
): AppLocale {
  if (isAppLocale(visitor)) return visitor;
  if (isAppLocale(build)) return build;
  return resolveLocale(app);
}

/** Calls get_story_locale with a token; resolves with the function's answer. */
export type FetchStoryLocale = (token: string) => PromiseLike<{ data: unknown; error: unknown }>;

/** The story language of the shared build a token opens, or null when none or on failure. */
export async function requestStoryLocale(
  token: string,
  fetchLocale: FetchStoryLocale,
): Promise<AppLocale | null> {
  if (!isUuid(token)) return null;
  try {
    const { data, error } = await fetchLocale(token);
    return !error && isAppLocale(data) ? data : null;
  } catch {
    return null;
  }
}
