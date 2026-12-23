// The story page's service worker (build-story-sharing: Story Update Notifications).
// It shows the notifications the server pushes, with the story open or closed, and brings
// the story forward when one is clicked. Without push, story pages show their notifications
// through it, since Android Chrome offers no notifications to a page itself.
// It has no fetch handler and no cache, so it never touches how pages load.

// A visitor's older worker may not handle pushes: replace it at once.
self.addEventListener("install", () => self.skipWaiting());

self.addEventListener("push", (event) => {
  const { title, body, tag, path } = event.data.json();
  const url = new URL(path, self.location.origin).href;
  event.waitUntil(self.registration.showNotification(title, { body, tag, data: { url } }));
});

self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const url = event.notification.data?.url;
  if (typeof url !== "string") return;
  const path = new URL(url).pathname;
  event.waitUntil(
    self.clients.matchAll({ type: "window", includeUncontrolled: true }).then((windows) => {
      const story = windows.find((client) => new URL(client.url).pathname === path);
      if (!story) return self.clients.openWindow(url);
      story.postMessage({ type: "story-notification-click" });
      return story.focus();
    }),
  );
});
