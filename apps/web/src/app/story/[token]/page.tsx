import type { Metadata } from "next";
import { StoryIntl } from "@/components/story/StoryIntl";
import { StoryNotFound } from "@/components/story/StoryNotFound";
import { StoryScreen } from "@/components/story/StoryScreen";
import { loadStoryGuitar } from "@/lib/story/guitarServer";
import { requestStory } from "@/lib/story/load";
import { requestStoryLocale } from "@/lib/story/locale";
import { storyPushKeys } from "@/lib/story/push";
import { createClient } from "@/lib/supabase/server";

// build-story-sharing: Story on the Home Screen.
export async function generateMetadata({ params }: PageProps<"/story/[token]">): Promise<Metadata> {
  const { token } = await params;
  return { manifest: `/story/${encodeURIComponent(token)}/manifest.webmanifest` };
}

// build-story-sharing: Public Story Route. Served to anyone, signed in or not, without the
// shell; the token alone opens the story.
export default async function StoryPage({ params }: PageProps<"/story/[token]">) {
  const { token } = await params;
  const [load, guitar, locale] = await Promise.all([
    requestStory(token, async (value) =>
      (await createClient()).rpc("get_build_story", { p_token: value }),
    ),
    loadStoryGuitar(token),
    requestStoryLocale(token, async (value) =>
      (await createClient()).rpc("get_story_locale", { p_token: value }),
    ),
  ]);
  return (
    <StoryIntl build={locale}>
      {load.kind === "story" ? (
        <StoryScreen
          token={token}
          initial={load.story}
          guitar={guitar}
          pushKey={storyPushKeys()?.publicKey ?? null}
        />
      ) : (
        <StoryNotFound reason={load.kind} />
      )}
    </StoryIntl>
  );
}
