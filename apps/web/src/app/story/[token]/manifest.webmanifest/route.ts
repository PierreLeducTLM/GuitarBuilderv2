import { themes } from "@gb/ui/tokens";
import { requestStory } from "@/lib/story/load";
import { createClient } from "@/lib/supabase/server";

/**
 * The story as a Home Screen app (build-story-sharing: Story on the Home Screen). iPhones
 * and iPads offer notifications only to those. It opens on this story, not on the app.
 */
export async function GET(
  _request: Request,
  { params }: RouteContext<"/story/[token]/manifest.webmanifest">,
) {
  const { token } = await params;
  const load = await requestStory(token, async (value) =>
    (await createClient()).rpc("get_build_story", { p_token: value }),
  );
  if (load.kind !== "story") return new Response(null, { status: 404 });
  const path = `/story/${token}`;
  return Response.json(
    {
      id: path,
      name: load.story.name,
      short_name: load.story.name,
      start_url: path,
      scope: path,
      display: "standalone",
      background_color: themes.dark.ground,
      theme_color: themes.dark.ground,
    },
    { headers: { "content-type": "application/manifest+json", "cache-control": "no-store" } },
  );
}
