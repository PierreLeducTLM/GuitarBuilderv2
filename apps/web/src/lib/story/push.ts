// Push notifications of a story's new steps, on the server (build-story-sharing: Story
// Update Notifications, Story Update Subscriptions; story-push-notifications design 1 and 5).
import { createHash } from "node:crypto";
import { sendNotification } from "web-push";

/** The site's key pair for push services. The public key is given to browsers. */
export interface PushKeys {
  publicKey: string;
  privateKey: string;
}

/** The push keys, or null when the site has none: notifications then need the page open. */
export function storyPushKeys(
  env: Record<string, string | undefined> = process.env,
): PushKeys | null {
  const publicKey = env.STORY_PUSH_PUBLIC_KEY?.trim();
  const privateKey = env.STORY_PUSH_PRIVATE_KEY?.trim();
  return publicKey && privateKey ? { publicKey, privateKey } : null;
}

/** A browser to notify, as claim_story_announcement returns it. */
export interface StorySubscriber {
  id: string;
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** What public/story/sw.js shows. */
export interface StoryPushMessage {
  title: string;
  body: string;
  tag: string;
  /** The story's path on this site. */
  path: string;
}

export type SendResult = "sent" | "gone" | "failed";

/** A phone that was off for longer than a day has nothing urgent to learn. */
const KEPT_SECONDS = 24 * 60 * 60;
const TIMEOUT_MS = 10_000;

/** What a push is sent with. The topic, which push services see, must not reveal the link. */
export function pushOptions(keys: PushKeys, contact: string, tag: string) {
  return {
    vapidDetails: { subject: contact, ...keys },
    TTL: KEPT_SECONDS,
    topic: createHash("sha256").update(tag).digest("base64url").slice(0, 32),
    timeout: TIMEOUT_MS,
  };
}

/** Sends one notification. "gone" means that the browser's subscription no longer exists. */
export async function sendStoryPush(
  subscriber: StorySubscriber,
  message: StoryPushMessage,
  keys: PushKeys,
  contact: string,
  send: typeof sendNotification = sendNotification,
): Promise<SendResult> {
  try {
    await send(
      {
        endpoint: subscriber.endpoint,
        keys: { p256dh: subscriber.p256dh, auth: subscriber.auth },
      },
      JSON.stringify(message),
      pushOptions(keys, contact, message.tag),
    );
    return "sent";
  } catch (error) {
    const status = (error as { statusCode?: unknown }).statusCode;
    if (status === 404 || status === 410) return "gone";
    // The address identifies a visitor's browser, so only the status is logged.
    console.error("Story notification not sent:", status ?? "no answer");
    return "failed";
  }
}
