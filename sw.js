// Offline werken: de app en alle opnames worden op het toestel bewaard.
// Verhoog VERSION bij elke nieuwe versie, dan halen toestellen de update op.
const VERSION = "wordtopia-0.1.4";
const SHELL = [
  "./", "index.html", "manifest.webmanifest", "css/style.css",
  "js/app.js", "js/content.js", "js/engine.js", "js/pixel.js", "js/audio.js", "js/sync.js",
  "fonts/andika-latin-400-normal.woff2", "fonts/andika-latin-700-normal.woff2", "fonts/press-start-2p-latin-400-normal.woff2",
  "icons/icon-192.png", "icons/icon-512.png", "audio/index.json",
];

self.addEventListener("install", (e) => {
  e.waitUntil((async () => {
    const cache = await caches.open(VERSION);
    await cache.addAll(SHELL);
    // opnames mee in de cache, als ze er zijn
    try {
      const idx = await (await fetch("audio/index.json", { cache: "no-cache" })).json();
      const files = [
        ...(idx.en || []).map((id) => `audio/en/${id}.mp3`),
        ...(idx.sentence || []).map((id) => `audio/sentence/${id}.mp3`),
        ...(idx.nl || []).map((id) => `audio/nl/${id}.mp3`),
      ];
      await cache.addAll(files);
    } catch (_) {}
    self.skipWaiting();
  })());
});

self.addEventListener("activate", (e) => {
  e.waitUntil((async () => {
    for (const k of await caches.keys()) if (k !== VERSION) await caches.delete(k);
    self.clients.claim();
  })());
});

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (url.origin !== location.origin || e.request.method !== "GET") return; // GitHub-API niet onderscheppen
  e.respondWith((async () => {
    const cached = await caches.match(e.request, { ignoreSearch: true });
    if (cached) return cached;
    try {
      const r = await fetch(e.request);
      if (r.ok) (await caches.open(VERSION)).put(e.request, r.clone());
      return r;
    } catch (_) {
      return caches.match("index.html");
    }
  })());
});
