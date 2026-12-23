// Announcing a build's new timeline step to the visitors who follow its story
// (build-story-sharing: Story Update Notifications).
import type { AppLocale } from "@/i18n/config";
import type { SendResult, StoryPushMessage, StorySubscriber } from "./push";

export interface DueSubscriber extends StorySubscriber {
  locale: AppLocale;
  buildName: string;
}

export interface AnnounceSteps {
  /** The build's share token, for its owner only; null for anyone else or when not shared. */
  ownToken: () => Promise<string | null>;
  /** Takes the due announcement: the browsers to notify, none when nothing is due. */
  claim: () => Promise<DueSubscriber[]>;
  text: (locale: AppLocale, buildName: string) => Promise<{ title: string; body: string }>;
  send: (subscriber: StorySubscriber, message: StoryPushMessage) => Promise<SendResult>;
  /** Forgets the subscriptions that no longer exist. */
  forget: (ids: string[]) => Promise<void>;
}

/** Notifies everyone who follows the story, once per due announcement. */
export async function announceStory(steps: AnnounceSteps): Promise<void> {
  const token = await steps.ownToken();
  if (!token) return;
  const subscribers = await steps.claim();
  const results = await Promise.all(
    subscribers.map(async (subscriber) => {
      const text = await steps.text(subscriber.locale, subscriber.buildName);
      return steps.send(subscriber, { ...text, tag: `story-${token}`, path: `/story/${token}` });
    }),
  );
  const gone = subscribers.filter((_, index) => results[index] === "gone").map(({ id }) => id);
  if (gone.length > 0) await steps.forget(gone);
}
