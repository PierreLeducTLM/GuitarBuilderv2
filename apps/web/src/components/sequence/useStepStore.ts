"use client";

import type { Json, StepChange, StepEntry } from "@gb/db";
import { useToast } from "@gb/ui";
import { useRouter } from "next/navigation";
import { useTranslations } from "next-intl";
import { useEffect, useRef, useState, useSyncExternalStore } from "react";
import { mergeStepState } from "@/lib/sequence/state";
import { StepStore } from "@/lib/sequence/store";
import type { StepKey } from "@/lib/sequence/template";
import { createClient } from "@/lib/supabase/client";

/**
 * Has the server notify the visitors following the build's story, if the change just saved
 * added a step to it (build-story-sharing: Story Update Notifications). The database
 * decides that; a lost request is made up for by the next one.
 */
function announceStory(buildId: string) {
  fetch(`/builds/${buildId}/announce`, { method: "POST", keepalive: true }).catch(() => {});
}

/** Sends one step change through update_build_step; rejects when it was not saved. */
async function saveStepChange(buildId: string, key: StepKey, change: StepChange) {
  const { data, error } = await createClient().rpc("update_build_step", {
    p_build_id: buildId,
    p_step_key: key,
    p_change: change as unknown as Json,
  });
  if (error || !data) throw error ?? new Error("Step change not saved");
  const entry = data as unknown as StepEntry;
  if (entry.completed) announceStory(buildId);
  return entry;
}

/**
 * The build's step store, created once per build: shows changes at once, saves them in
 * order, and shows "Failed to save changes" when a save fails. Pending drafts are saved
 * when the page is hidden or left.
 */
export function useStepStore(buildId: string, storedState: unknown) {
  const t = useTranslations("builds");
  const toast = useToast();
  const router = useRouter();
  const report = useRef(() => {});
  report.current = () => toast.show({ type: "error", message: t("saveFailed") });
  // The first saved change of a visit makes this build the most recently changed one:
  // refresh the server-rendered sidebar so its recent builds follow (Desktop Sidebar).
  const refreshed = useRef(false);
  const saved = useRef(() => {});
  saved.current = () => {
    if (refreshed.current) return;
    refreshed.current = true;
    router.refresh();
  };

  const [store] = useState(
    () =>
      new StepStore({
        initial: mergeStepState(storedState),
        save: (key, change) => saveStepChange(buildId, key, change),
        onSaveFailed: () => report.current(),
        onSaved: () => saved.current(),
      }),
  );
  const states = useSyncExternalStore(store.subscribe, store.getSnapshot, store.getSnapshot);

  useEffect(() => {
    const flushWhenHidden = () => {
      if (document.visibilityState === "hidden") store.flushDrafts();
    };
    const flush = () => store.flushDrafts();
    document.addEventListener("visibilitychange", flushWhenHidden);
    window.addEventListener("pagehide", flush);
    return () => {
      document.removeEventListener("visibilitychange", flushWhenHidden);
      window.removeEventListener("pagehide", flush);
      store.flushDrafts();
    };
  }, [store]);

  return { store, states };
}
