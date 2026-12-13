import { StoryNotFound } from "@/components/story/StoryNotFound";
import { StoryScreen } from "@/components/story/StoryScreen";
import { loadStoryGuitar } from "@/lib/story/guitarServer";
import { requestStory } from "@/lib/story/load";
import { createClient } from "@/lib/supabase/server";

// build-story-sharing: Public Story Route. Served to anyone, signed in or not, without the
// shell; the token alone opens the story.
export default async function StoryPage({ params }: PageProps<"/story/[token]">) {
  const { token } = await params;
  const [load, guitar] = await Promise.all([
    requestStory(token, async (value) =>
      (await createClient()).rpc("get_build_story", { p_token: value }),
    ),
    loadStoryGuitar(token),
  ]);
  if (load.kind !== "story") return <StoryNotFound reason={load.kind} />;
  return <StoryScreen token={token} initial={load.story} guitar={guitar} />;
}
