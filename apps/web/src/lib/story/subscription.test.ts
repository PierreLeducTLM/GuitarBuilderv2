import { describe, expect, it, vi } from "vitest";
import { type BrowserSubscription, followStory, unfollowStory } from "./subscription";

function subscription(keys: Record<string, string> = { p256dh: "key", auth: "secret" }) {
  return {
    endpoint: "https://web.push.apple.com/me",
    toJSON: () => ({ keys }),
    unsubscribe: vi.fn(async () => true),
  } satisfies BrowserSubscription;
}
const ADDRESS = { endpoint: "https://web.push.apple.com/me", p256dh: "key", auth: "secret" };

describe("followStory", () => {
  it("gives the browser's address to the server", async () => {
    const save = vi.fn(async () => true);
    const manager = { subscribe: async () => subscription(), getSubscription: async () => null };
    expect(await followStory(manager, "public", save)).toBe(true);
    expect(save).toHaveBeenCalledExactlyOnceWith(ADDRESS);
  });

  it("replaces a subscription made with an earlier key", async () => {
    const earlier = subscription();
    const subscribe = vi
      .fn(async () => subscription())
      .mockRejectedValueOnce(new Error("InvalidStateError"));
    const manager = { subscribe, getSubscription: async () => earlier };
    expect(await followStory(manager, "public", async () => true)).toBe(true);
    expect(earlier.unsubscribe).toHaveBeenCalledOnce();
  });

  it("reports that no push will arrive", async () => {
    const save = vi.fn(async () => true);
    const working = { subscribe: async () => subscription(), getSubscription: async () => null };
    const refusing = { ...working, subscribe: () => Promise.reject(new Error("refused")) };
    const keyless = { ...working, subscribe: async () => subscription({}) };
    expect(await followStory(undefined, "public", save)).toBe(false);
    expect(await followStory(working, null, save)).toBe(false);
    expect(await followStory(refusing, "public", save)).toBe(false);
    expect(await followStory(keyless, "public", save)).toBe(false);
    expect(save).not.toHaveBeenCalled();
    expect(await followStory(working, "public", async () => false)).toBe(false);
  });
});

describe("unfollowStory", () => {
  it("removes this story only and keeps the browser's subscription for the others", async () => {
    const current = subscription();
    const remove = vi.fn(async () => {});
    const manager = { subscribe: async () => current, getSubscription: async () => current };
    await unfollowStory(manager, remove);
    expect(remove).toHaveBeenCalledExactlyOnceWith(ADDRESS.endpoint);
    expect(current.unsubscribe).not.toHaveBeenCalled();
    await unfollowStory(undefined, remove);
    await unfollowStory(manager, () => Promise.reject(new Error("offline")));
  });
});
