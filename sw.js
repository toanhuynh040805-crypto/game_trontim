const version = "napdi-mobile-v3";
const files = [
  "/",
  "/style.css",
  "/app.js",
  "/local.js",
  "/engine.js",
  "/world.js",
  "/three.module.js",
  "/three.core.js",
  "/manifest.webmanifest",
  "/icon192.png",
  "/icon512.png",
];
self.addEventListener("install", (e) =>
  e.waitUntil(
    caches
      .open(version)
      .then((c) => c.addAll(files))
      .then(() => self.skipWaiting()),
  ),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const k of await caches.keys())
        if (k.startsWith("napdi-") && k !== version) await caches.delete(k);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (u.origin === location.origin && files.includes(u.pathname))
    e.respondWith(fetch(e.request).catch(() => caches.match(u.pathname)));
});
