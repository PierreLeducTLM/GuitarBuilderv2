import { cookies } from "next/headers";
import { NextIntlClientProvider } from "next-intl";
import type { ReactNode } from "react";
import { type AppLocale, LOCALE_COOKIE } from "@/i18n/config";
import { loadMessages } from "@/i18n/messages";
import { pickStoryLocale, STORY_LOCALE_COOKIE } from "@/lib/story/locale";

/** The language a story route is shown in, for its server components. */
export async function storyLocale(build: AppLocale | null): Promise<AppLocale> {
  const store = await cookies();
  return pickStoryLocale(
    store.get(STORY_LOCALE_COOKIE)?.value,
    build,
    store.get(LOCALE_COOKIE)?.value,
  );
}

/**
 * Shows a story route's labels in the story's language (build-story-sharing: Sharing
 * Localization): the visitor's choice on a story, else the build's story language. The
 * time zone and formats stay the request's.
 */
export async function StoryIntl({
  build,
  children,
}: {
  build: AppLocale | null;
  children: ReactNode;
}) {
  const locale = await storyLocale(build);
  return (
    <NextIntlClientProvider locale={locale} messages={await loadMessages(locale)}>
      <div lang={locale} className="contents">
        {children}
      </div>
    </NextIntlClientProvider>
  );
}
