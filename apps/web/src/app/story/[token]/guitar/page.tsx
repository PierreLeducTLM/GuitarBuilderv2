import { StoryGuitarViewer } from "@/components/story/StoryGuitarViewer";
import { StoryNotFound } from "@/components/story/StoryNotFound";
import { loadStoryGuitar } from "@/lib/story/guitarServer";
import { requestStory } from "@/lib/story/load";
import { createClient } from "@/lib/supabase/server";

// build-story-sharing: Story 3D Viewer. Like the story, served to anyone with the token,
// without the shell; a story that shows no guitar is not found.
export default async function StoryGuitarPage({ params }: PageProps<"/story/[token]/guitar">) {
  const { token } = await params;
  const [load, guitar] = await Promise.all([
    requestStory(token, async (value) =>
      (await createClient()).rpc("get_build_story", { p_token: value }),
    ),
    loadStoryGuitar(token),
  ]);
  if (load.kind !== "story") return <StoryNotFound reason={load.kind} />;
  if (!guitar) return <StoryNotFound reason="notFound" />;
  return <StoryGuitarViewer token={token} name={load.story.name} guitar={guitar} />;
}
