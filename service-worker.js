const CACHE = "darts-scorer";

// The page works offline only if all of its files are in this list.
const FILES = [
  "./",
  "style.css",
  "app.js",
  "game.js",
  "texts.js",
  "view.js",
  "manifest.webmanifest",
  "icons/icon.svg",
  "fonts/ibm-plex-sans-latin-400-normal.woff2",
  "fonts/ibm-plex-sans-latin-600-normal.woff2",
];

// addAll stores nothing if one file fails, so the cache never mixes two versions.
async function refreshCache() {
  const cache = await caches.open(CACHE);
  await cache.addAll(
    FILES.map((file) => new Request(file, { cache: "no-cache" })),
  );
}

async function cachedOrFetched(request) {
  const cache = await caches.open(CACHE);
  const cached = await cache.match(request, { ignoreSearch: true });
  return cached ?? fetch(request);
}

self.addEventListener("install", (event) => {
  self.skipWaiting();
  event.waitUntil(refreshCache());
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  if (event.request.method === "GET") {
    event.respondWith(cachedOrFetched(event.request));
  }
});

self.addEventListener("message", (event) => {
  if (event.data === "refresh") {
    event.waitUntil(
      refreshCache().catch((error) =>
        console.info("Keeping the cached files", error),
      ),
    );
  }
});
