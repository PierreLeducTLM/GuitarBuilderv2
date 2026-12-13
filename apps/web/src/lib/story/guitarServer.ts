import "server-only";
import { type Database, PART_PHOTOS_BUCKET } from "@gb/db";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import { isUuid } from "@/lib/builds/validation";
import { publicEnv } from "@/lib/env";
import { SIGNED_LINK_SECONDS } from "@/lib/parts/queries";
import { createClient } from "@/lib/supabase/server";
import { readStoryGuitar, type SignPhotos, type StoryGuitar, storySigningKey } from "./guitar";

/** Signs exactly the given part photo paths with the server-only key, for one hour. */
const signWithKey =
  (key: string): SignPhotos =>
  async (paths) => {
    const links = new Map<string, string>();
    const client = createSupabaseClient<Database>(publicEnv().supabaseUrl, key, {
      auth: { persistSession: false, autoRefreshToken: false },
    });
    const { data } = await client.storage
      .from(PART_PHOTOS_BUCKET)
      .createSignedUrls([...paths], SIGNED_LINK_SECONDS);
    for (const entry of data ?? []) {
      if (entry.path && entry.signedUrl) links.set(entry.path, entry.signedUrl);
    }
    return links;
  };

/** Without the key, no photo is signed: the model shows the species. */
const signNothing: SignPhotos = async () => new Map();

/**
 * The guitar a story token shows, or null when it shows none (build-story-sharing: Story
 * Guitar Photos, Story 3D Viewer, Anonymous Guitar Access). The token alone decides, in
 * get_story_guitar; the key signs only the photo paths that function returned.
 */
export async function loadStoryGuitar(token: string): Promise<StoryGuitar | null> {
  if (!isUuid(token)) return null;
  try {
    const supabase = await createClient();
    const { data, error } = await supabase.rpc("get_story_guitar", { p_token: token });
    if (error || data === null) return null;
    const key = storySigningKey();
    return await readStoryGuitar(data, key ? signWithKey(key) : signNothing);
  } catch {
    return null;
  }
}
