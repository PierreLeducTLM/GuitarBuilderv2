import { type AppLocale, isAppLocale } from "@/i18n/config";
import { createClient } from "@/lib/supabase/client";

/** The outcome of a sharing request: the current token (null when not shared), or a failure. */
export type ShareResult = { ok: true; token: string | null } | { ok: false };

type RpcAnswer = { data: string | null; error: unknown };

async function settle(request: PromiseLike<RpcAnswer>): Promise<ShareResult> {
  try {
    const { data, error } = await request;
    if (error) return { ok: false };
    return { ok: true, token: data ?? null };
  } catch {
    return { ok: false };
  }
}

/** The link token of one of the user's builds (build-story-sharing: Share State Consistency). */
export function readShareToken(buildId: string): Promise<ShareResult> {
  return settle(createClient().rpc("build_share_token", { p_build_id: buildId }));
}

/** Turns sharing of one of the user's builds on or off (Enable Sharing, Disable Sharing). */
export function setSharing(buildId: string, enabled: boolean): Promise<ShareResult> {
  return settle(
    createClient().rpc("set_build_sharing", { p_build_id: buildId, p_enabled: enabled }),
  );
}

/** The story's settings besides its link: shown guitar and story language. */
export interface ShareSettings {
  /** Whether the story shows the build's design (Show the Guitar Switch). */
  showGuitar: boolean;
  /** The language of the story's labels (Story Language). */
  locale: AppLocale;
}

/** The story settings of one of the user's builds, or null when they cannot be read. */
export async function readShareSettings(buildId: string): Promise<ShareSettings | null> {
  try {
    const { data, error } = await createClient()
      .from("builds")
      .select("share_design, share_locale")
      .eq("id", buildId)
      .maybeSingle();
    if (error || !data || !isAppLocale(data.share_locale)) return null;
    return { showGuitar: data.share_design === true, locale: data.share_locale };
  } catch {
    return null;
  }
}

/** Shows or hides the design on the story; resolves false when the server refuses. */
export async function setShareDesign(buildId: string, on: boolean): Promise<boolean> {
  try {
    const { data, error } = await createClient()
      .from("builds")
      .update({ share_design: on })
      .eq("id", buildId)
      .select("id");
    return !error && (data?.length ?? 0) > 0;
  } catch {
    return false;
  }
}

/** Sets the story's language; resolves false when the server refuses (Story Language). */
export async function setShareLocale(buildId: string, locale: AppLocale): Promise<boolean> {
  try {
    const { data, error } = await createClient()
      .from("builds")
      .update({ share_locale: locale })
      .eq("id", buildId)
      .select("id");
    return !error && (data?.length ?? 0) > 0;
  } catch {
    return false;
  }
}
