import { StoryGuitarViewer } from "@/components/story/StoryGuitarViewer";
import { StoryIntl } from "@/components/story/StoryIntl";
import { StoryNotFound } from "@/components/story/StoryNotFound";
import { loadStoryGuitar } from "@/lib/story/guitarServer";
import { requestStory } from "@/lib/story/load";
import { requestStoryLocale } from "@/lib/story/locale";
import { createClient } from "@/lib/supabase/server";

// build-story-sharing: Story 3D Viewer. Like the story, served to anyone with the token,
// without the shell; a story that shows no guitar is not found.
export default async function StoryGuitarPage({ params }: PageProps<"/story/[token]/guitar">) {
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
      {load.kind !== "story" ? (
        <StoryNotFound reason={load.kind} />
      ) : guitar ? (
        <StoryGuitarViewer token={token} name={load.story.name} guitar={guitar} />
      ) : (
        <StoryNotFound reason="notFound" />
      )}
    </StoryIntl>
  );
}
