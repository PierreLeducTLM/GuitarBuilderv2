"use client";

import { useToast } from "@gb/ui";
import { useLocale, useTranslations } from "next-intl";
import { useEffect, useRef, useState } from "react";
import { LanguageSwitcher } from "@/components/LanguageSwitcher";
import { displayGraph } from "@/lib/sequence/variant";
import type { StoryGuitar } from "@/lib/story/guitar";
import { STORY_LOCALE_COOKIE } from "@/lib/story/locale";
import { type Story, storyTimeline } from "@/lib/story/story";
import { followStory, unfollowStory } from "@/lib/story/subscription";
import { shouldNotify } from "@/lib/story/updates";
import { registerStoryWorker } from "@/lib/story/worker";
import { createClient } from "@/lib/supabase/client";
import { StoryGuitarPhotos } from "./StoryGuitarPhotos";
import { StoryUpdates } from "./StoryUpdates";
import { StoryView } from "./StoryView";
import { useStory } from "./useStory";
import { useStorySignals } from "./useStorySignals";

export interface StoryScreenProps {
  token: string;
  initial: Story;
  /** The guitar the owner shows, as the story was opened (Story Guitar Photos). */
  guitar?: StoryGuitar | null;
  /** The site's public push key, or null when it cannot push. */
  pushKey?: string | null;
}

/** Number of steps in a story's timeline. */
const timelineLength = (story: Story) =>
  storyTimeline(displayGraph(story.variant), story.states).length;

/** What the page needs from the story worker's registration. */
type NotificationRegistration = Pick<ServiceWorkerRegistration, "showNotification" | "pushManager">;

/**
 * The public story page in the browser (build-story-sharing: Live Story Updates, Story
 * Update Notifications). While updates are on, each change to the build refreshes the
 * story, and so does coming back to the page, which phones suspend in the background. The
 * server pushes a notification of each new step; where it cannot, the page shows it.
 * Clicking one brings the latest step into view.
 */
export function StoryScreen({ token, initial, guitar = null, pushKey = null }: StoryScreenProps) {
  const t = useTranslations("story.updates");
  const locale = useLocale();
  const toast = useToast();
  const { story, refresh } = useStory(token, initial);
  const [updatesOn, setUpdatesOn] = useState(false);
  const worker = useRef<NotificationRegistration | null>(null);
  const shownSteps = useRef(timelineLength(initial));
  /** What the visitor wants now, while a subscription is still being made. */
  const wanted = useRef(false);
  /** Whether the server notifies this browser, so that the page does not. */
  const pushed = useRef(false);
  /** The visitor turned updates on during this visit, and has not been told the limits. */
  const chosen = useRef(false);
  const [clicks, setClicks] = useState(0);

  const unfollow = useRef(() => {});
  unfollow.current = () => {
    pushed.current = false;
    void unfollowStory(worker.current?.pushManager, (endpoint) =>
      createClient().rpc("unsubscribe_from_story", { p_token: token, p_endpoint: endpoint }),
    );
  };

  function changeUpdates(on: boolean, byVisitor: boolean) {
    wanted.current = on;
    chosen.current = on && byVisitor;
    if (!on) unfollow.current();
    setUpdatesOn(on);
  }

  const warnPageOnly = useRef(() => {});
  warnPageOnly.current = () => {
    if (!chosen.current) return;
    toast.show({ type: "info", message: t("pageOnly"), duration: 6000 });
  };

  useEffect(() => {
    if (!updatesOn) return;
    void (async () => {
      const registration = await registerStoryWorker(navigator.serviceWorker);
      worker.current = registration;
      const following = await followStory(registration?.pushManager, pushKey, async (address) => {
        const { data } = await createClient().rpc("subscribe_to_story", {
          p_token: token,
          p_endpoint: address.endpoint,
          p_p256dh: address.p256dh,
          p_auth: address.auth,
          p_locale: locale,
        });
        return data === true;
      });
      if (!wanted.current) {
        unfollow.current();
        return;
      }
      pushed.current = following;
      if (!following) warnPageOnly.current();
      chosen.current = false;
    })();
  }, [updatesOn, token, pushKey, locale]);

  /** Refreshes the story and tells whether its timeline grew. */
  const catchUp = useRef(async (): Promise<string | null> => null);
  catchUp.current = async () => {
    const load = await refresh();
    if (load.kind !== "story") return null;
    const previous = shownSteps.current;
    shownSteps.current = timelineLength(load.story);
    return shouldNotify(previous, shownSteps.current) ? load.story.name : null;
  };

  useEffect(() => {
    if (!updatesOn) return;
    const onVisible = () => {
      if (document.visibilityState === "visible") void catchUp.current();
    };
    document.addEventListener("visibilitychange", onVisible);
    return () => document.removeEventListener("visibilitychange", onVisible);
  }, [updatesOn]);

  // After a click, once the refreshed story is on the page.
  useEffect(() => {
    if (clicks === 0) return;
    document.querySelector("[data-latest-step]")?.scrollIntoView({ behavior: "smooth" });
  }, [clicks]);

  useEffect(() => {
    const container = navigator.serviceWorker;
    if (!container) return;
    const onMessage = async (event: MessageEvent) => {
      if (event.data?.type !== "story-notification-click") return;
      await catchUp.current();
      setClicks((count) => count + 1);
    };
    container.addEventListener("message", onMessage);
    return () => container.removeEventListener("message", onMessage);
  }, []);

  useStorySignals(token, updatesOn, async () => {
    const name = await catchUp.current();
    if (name === null || pushed.current) return;
    void worker.current?.showNotification(t("notification.title", { name }), {
      body: t("notification.body"),
      tag: `story-${token}`,
      data: { url: window.location.href },
    });
  });

  return (
    <StoryView
      story={story}
      headerAction={
        <div className="flex flex-wrap items-center gap-2">
          <LanguageSwitcher cookie={STORY_LOCALE_COOKIE} />
          <StoryUpdates token={token} onChange={changeUpdates} />
        </div>
      }
      guitar={
        guitar && story ? (
          <StoryGuitarPhotos token={token} name={story.name} guitar={guitar} />
        ) : null
      }
    />
  );
}
