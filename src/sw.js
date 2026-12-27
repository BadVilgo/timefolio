const version = "timefolio-shell-VERSION";
const assets = ASSETS;
self.addEventListener("install", (e) =>
  e.waitUntil(caches.open(version).then((c) => c.addAll(assets))),
);
self.addEventListener("activate", (e) =>
  e.waitUntil(
    (async () => {
      for (const key of await caches.keys())
        if (key.startsWith("timefolio-shell-") && key !== version)
          await caches.delete(key);
      await self.clients.claim();
    })(),
  ),
);
self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  if (
    url.origin !== location.origin ||
    e.request.method !== "GET" ||
    !assets.includes(url.pathname)
  )
    return;
  e.respondWith(
    fetch(e.request).catch(() =>
      caches.open(version).then((c) => c.match(url.pathname)),
    ),
  );
});
