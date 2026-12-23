import type { Database } from "@gb/db";
import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { NextRequest } from "next/server";
import { createTranslator } from "next-intl";
import { type AppLocale, isAppLocale } from "@/i18n/config";
import { loadMessages } from "@/i18n/messages";
import { isUuid } from "@/lib/builds/validation";
import { publicEnv } from "@/lib/env";
import { announceStory } from "@/lib/story/announce";
import { storySigningKey } from "@/lib/story/guitar";
import { sendStoryPush, storyPushKeys } from "@/lib/story/push";
import { createClient } from "@/lib/supabase/server";

async function notificationText(locale: AppLocale, name: string) {
  const t = createTranslator({
    locale,
    messages: await loadMessages(locale),
    namespace: "story.updates.notification",
  });
  return { title: t("title", { name }), body: t("body") };
}

/**
 * Sends a build's due story notifications (build-story-sharing: Story Update
 * Notifications). The owner's app calls it after saving a step. The caller's session
 * proves the ownership; the secret key then reads the subscriptions, which nobody else can.
 * The answer is always the same, so it tells nothing about a build.
 */
export async function POST(
  request: NextRequest,
  { params }: RouteContext<"/builds/[id]/announce">,
) {
  const { id } = await params;
  const done = new Response(null, { status: 204 });
  const keys = storyPushKeys();
  const secretKey = storySigningKey();
  if (!keys || !secretKey || !isUuid(id)) return done;

  const server = createSupabaseClient<Database>(publicEnv().supabaseUrl, secretKey, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  // Push services want a way to reach the sender: the site itself.
  const { origin } = request.nextUrl;
  const contact = origin.startsWith("https://") ? origin : "https://localhost";
  try {
    await announceStory({
      ownToken: async () => {
        const session = await createClient();
        const { data } = await session.rpc("build_share_token", { p_build_id: id });
        return data ?? null;
      },
      claim: async () => {
        const { data, error } = await server.rpc("claim_story_announcement", { p_build_id: id });
        if (error) throw error;
        return data.map(({ build_name, locale, ...subscriber }) => ({
          ...subscriber,
          buildName: build_name,
          locale: isAppLocale(locale) ? locale : "en",
        }));
      },
      text: notificationText,
      send: (subscriber, message) => sendStoryPush(subscriber, message, keys, contact),
      forget: async (ids) => {
        await server.from("story_subscriptions").delete().in("id", ids);
      },
    });
  } catch (error) {
    console.error("Story announcement failed:", (error as { message?: unknown }).message);
  }
  return done;
}
