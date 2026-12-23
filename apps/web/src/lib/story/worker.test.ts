// build-story-sharing: Story Update Notifications. The story's service worker only shows
// notifications and brings the story forward when one is clicked.
import { readFileSync } from "node:fs";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { runInNewContext } from "node:vm";
import { describe, expect, it, vi } from "vitest";
import {
  needsHomeScreen,
  notificationsSupported,
  registerStoryWorker,
  STORY_WORKER_SCOPE,
  STORY_WORKER_URL,
} from "./worker";

const STORY_URL = "https://guitar.example/story/dddddddd-0000-4000-8000-00000000000d";

describe("notificationsSupported", () => {
  it("needs both page notifications and service workers", () => {
    const pageNotifications = { Notification: {} };
    expect(notificationsSupported({ ...pageNotifications, navigator: { serviceWorker: {} } })).toBe(
      true,
    );
    expect(notificationsSupported({ navigator: { serviceWorker: {} } })).toBe(false);
    expect(notificationsSupported({ ...pageNotifications, navigator: {} })).toBe(false);
  });
});

describe("needsHomeScreen", () => {
  const IPHONE = "Mozilla/5.0 (iPhone; CPU iPhone OS 18_5 like Mac OS X) Version/18.5 Safari/604.1";
  const MAC = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) Version/18.5 Safari/605.1.15";
  it.each([
    ["an iPhone's Safari tab", { userAgent: IPHONE, maxTouchPoints: 5, standalone: false }, true],
    ["an iPad, which says it is a Mac", { userAgent: MAC, maxTouchPoints: 5 }, true],
    ["the Home Screen", { userAgent: IPHONE, maxTouchPoints: 5, standalone: true }, false],
    ["a Mac", { userAgent: MAC, maxTouchPoints: 0 }, false],
    ["Android", { userAgent: "Mozilla/5.0 (Linux; Android 16)", maxTouchPoints: 5 }, false],
  ])("for %s", (_, navigator, needed) => {
    expect(needsHomeScreen({ navigator })).toBe(needed);
  });
});

describe("registerStoryWorker", () => {
  it("registers the story worker for story pages and waits until it is ready", async () => {
    const registration = { scope: "https://guitar.example/story/" };
    const register = vi.fn(() => Promise.resolve(registration));
    expect(await registerStoryWorker({ register, ready: Promise.resolve(registration) })).toBe(
      registration,
    );
    expect(register).toHaveBeenCalledWith(STORY_WORKER_URL, { scope: STORY_WORKER_SCOPE });
    expect([STORY_WORKER_URL, STORY_WORKER_SCOPE]).toEqual(["/story/sw.js", "/story/"]);
  });

  it("gives nothing without service workers or when registration fails", async () => {
    expect(await registerStoryWorker(undefined)).toBeNull();
    const register = () => Promise.reject(new Error("SecurityError"));
    expect(await registerStoryWorker({ register, ready: new Promise(() => {}) })).toBeNull();
  });
});

type Listener = (event: unknown) => void;

/** Runs public/story/sw.js against a fake worker global and returns its listeners. */
function loadWorker(windows: { url: string }[]) {
  const listeners = new Map<string, Listener>();
  const openWindow = vi.fn(() => Promise.resolve(null));
  const showNotification = vi.fn(() => Promise.resolve());
  const skipWaiting = vi.fn();
  const clients = { matchAll: vi.fn(() => Promise.resolve(windows)), openWindow };
  const source = readFileSync(
    join(dirname(fileURLToPath(import.meta.url)), "../../../public/story/sw.js"),
    "utf8",
  );
  runInNewContext(source, {
    URL,
    self: {
      clients,
      skipWaiting,
      registration: { showNotification },
      location: { origin: "https://guitar.example" },
      addEventListener: (type: string, listener: Listener) => listeners.set(type, listener),
    },
  });
  return { listeners, clients, openWindow, showNotification, skipWaiting };
}

function click(listener: Listener | undefined, url: string | undefined) {
  const close = vi.fn();
  let work: Promise<unknown> = Promise.resolve();
  listener?.({
    notification: { close, data: url === undefined ? undefined : { url } },
    waitUntil: (promise: Promise<unknown>) => {
      work = promise;
    },
  });
  return { close, done: () => work };
}

function storyWindow(url: string) {
  return { url, focus: vi.fn(() => Promise.resolve()), postMessage: vi.fn() };
}

describe("the story service worker", () => {
  it("handles pushes and notification clicks only: no fetch handler, no cache", () => {
    const { listeners } = loadWorker([]);
    expect([...listeners.keys()]).toEqual(["install", "push", "notificationclick"]);
  });

  it("replaces a visitor's older worker at once", () => {
    const worker = loadWorker([]);
    worker.listeners.get("install")?.({});
    expect(worker.skipWaiting).toHaveBeenCalledOnce();
  });

  it("shows a pushed notification that opens its story", async () => {
    const worker = loadWorker([]);
    const waitUntil = vi.fn();
    const path = new URL(STORY_URL).pathname;
    const message = { title: "Update: OM #3", body: "New progress", tag: "story-x", path };
    worker.listeners.get("push")?.({ data: { json: () => message }, waitUntil });
    expect(waitUntil).toHaveBeenCalledOnce();
    expect(worker.showNotification).toHaveBeenCalledExactlyOnceWith("Update: OM #3", {
      body: "New progress",
      tag: "story-x",
      data: { url: STORY_URL },
    });
  });

  it("brings the open story forward and asks it to show the latest step", async () => {
    const other = storyWindow("https://guitar.example/story/eeeeeeee-0000-4000-8000-00000000000e");
    const story = storyWindow(`${STORY_URL}#top`);
    const worker = loadWorker([other, story]);
    const clicked = click(worker.listeners.get("notificationclick"), STORY_URL);
    await clicked.done();
    expect(clicked.close).toHaveBeenCalledOnce();
    expect(worker.clients.matchAll).toHaveBeenCalledWith({
      type: "window",
      includeUncontrolled: true,
    });
    expect(story.focus).toHaveBeenCalledOnce();
    expect(story.postMessage).toHaveBeenCalledWith({ type: "story-notification-click" });
    expect(other.focus).not.toHaveBeenCalled();
    expect(worker.openWindow).not.toHaveBeenCalled();
  });

  it("opens the story when it is no longer open", async () => {
    const worker = loadWorker([]);
    await click(worker.listeners.get("notificationclick"), STORY_URL).done();
    expect(worker.openWindow).toHaveBeenCalledWith(STORY_URL);
  });

  it("only closes a notification that names no story", async () => {
    const worker = loadWorker([]);
    const clicked = click(worker.listeners.get("notificationclick"), undefined);
    await clicked.done();
    expect(clicked.close).toHaveBeenCalledOnce();
    expect(worker.clients.matchAll).not.toHaveBeenCalled();
  });
});
