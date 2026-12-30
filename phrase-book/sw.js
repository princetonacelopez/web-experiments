// Change the number whenever a file below changes
const CACHE = "phrase-book-1";
const FILES = ["./", "./style.css", "./script.js", "./manifest.webmanifest", "./icon-192.png", "./icon-512.png", "../shared/shell.css", "../shared/tokens.css", "../shared/shell.js"];

self.addEventListener("install", (event) => {
  // Past the browser's own cache, so an update never mixes old and new files
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(FILES.map((url) => new Request(url, { cache: "reload" })))));
});
self.addEventListener("activate", (event) => {
  event.waitUntil((async () => {
    // Other experiments share this address, so only this one's old caches go
    for (const key of await caches.keys()) if (key.startsWith("phrase-book-") && key !== CACHE) await caches.delete(key);
    await self.clients.claim();
  })());
});
self.addEventListener("message", (event) => event.data === "use" && self.skipWaiting());
self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const isFont = /fonts\.(googleapis|gstatic)\.com$/.test(new URL(request.url).hostname);
  event.respondWith((async () => {
    const cache = await caches.open(CACHE);
    const saved = await cache.match(request, { ignoreSearch: request.mode === "navigate" });
    if (saved) return saved;
    const response = await fetch(request);
    if (isFont) cache.put(request, response.clone());
    return response;
  })());
});
