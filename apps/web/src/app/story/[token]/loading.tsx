import { TraceMark } from "@gb/ui";
import { getTranslations } from "next-intl/server";
import { storyLocale } from "@/components/story/StoryIntl";

// build-story-sharing: Public Story Route, "Loading build story...". The build is not known
// yet: the visitor's choice on a story, else the app language.
export default async function StoryLoading() {
  const t = await getTranslations({ locale: await storyLocale(null), namespace: "story" });
  return (
    <div
      role="status"
      aria-live="polite"
      className="fixed inset-0 flex flex-col items-center justify-center gap-4 bg-ground"
    >
      <TraceMark size={56} animated />
      <p className="font-mono text-sm tracking-wider text-fg-dim">{t("loading")}</p>
    </div>
  );
}
