// This browser's push subscription to a story (build-story-sharing: Story Update
// Subscriptions). The browser has one subscription for all stories; the server keeps, per
// story, who follows it. Turning one story off therefore leaves the browser's alone.

export interface PushAddress {
  endpoint: string;
  p256dh: string;
  auth: string;
}

/** The parts of a PushSubscription and its manager that are used. */
export interface BrowserSubscription {
  endpoint: string;
  toJSON(): { keys?: Record<string, string> };
  unsubscribe(): Promise<boolean>;
}
export interface BrowserPushManager {
  getSubscription(): Promise<BrowserSubscription | null>;
  subscribe(options: {
    userVisibleOnly: boolean;
    applicationServerKey: string;
  }): Promise<BrowserSubscription>;
}

/**
 * Subscribes this browser and hands its address to `save`. Resolves with whether pushes
 * will arrive: false when the browser refuses or the address was not saved.
 */
export async function followStory(
  manager: BrowserPushManager | undefined,
  publicKey: string | null,
  save: (address: PushAddress) => PromiseLike<boolean>,
): Promise<boolean> {
  if (!manager || !publicKey) return false;
  const options = { userVisibleOnly: true, applicationServerKey: publicKey };
  try {
    const subscription = await manager.subscribe(options).catch(async (error: unknown) => {
      // A subscription made with the site's earlier key has to go first.
      const earlier = await manager.getSubscription();
      if (!earlier) throw error;
      await earlier.unsubscribe();
      return manager.subscribe(options);
    });
    const { p256dh, auth } = subscription.toJSON().keys ?? {};
    if (!p256dh || !auth) return false;
    return await save({ endpoint: subscription.endpoint, p256dh, auth });
  } catch {
    return false;
  }
}

/** Has the server forget this browser for one story; `remove` gets the browser's address. */
export async function unfollowStory(
  manager: BrowserPushManager | undefined,
  remove: (endpoint: string) => PromiseLike<unknown>,
): Promise<void> {
  try {
    const subscription = await manager?.getSubscription();
    if (subscription) await remove(subscription.endpoint);
  } catch {
    // The subscription ends on its own when the link does.
  }
}
