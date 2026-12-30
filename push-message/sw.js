// Runs without the page. The browser wakes it for a push or a press on a notification.
const show = ({ title, body, actions = [] }) => self.registration.showNotification(title || "Push message", {
  body,
  icon: "./icon-192.png",
  badge: "./badge-96.png",
  tag: "push-message", // A newer message replaces the last one
  renotify: true,
  data: { actions },
  actions: actions.slice(0, 2).map((title, i) => ({ action: String(i), title })),
});

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) => event.waitUntil(self.clients.claim()));
self.addEventListener("push", (event) => {
  let message = {};
  try {
    message = event.data?.json() ?? {};
  } catch {
    message = { body: event.data.text() };
  }
  event.waitUntil(show(message));
});
self.addEventListener("message", (event) => {
  // Waiting here keeps the timer going when the page is in the background
  if (event.data.send) event.waitUntil(new Promise((resolve) => setTimeout(resolve, event.data.wait * 1000)).then(() => show(event.data.send)).then(() => event.source?.postMessage({ sent: true })));
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  const label = event.notification.data?.actions?.[event.action];
  const words = label ? `Pressed “${label}”` : "Pressed the message";
  event.waitUntil((async () => {
    const pages = await self.clients.matchAll({ type: "window", includeUncontrolled: true });
    const page = pages.find((client) => client.url.startsWith(self.registration.scope));
    if (page) {
      await page.focus().catch(() => {});
      page.postMessage({ came: words });
    } else await self.clients.openWindow(`./#${encodeURIComponent(words)}`);
  })());
});
