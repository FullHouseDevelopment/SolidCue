const CACHE = "stageplay-v45";
const ASSETS = [
  "./",
  "./index.html",
  "./css/app.css",
  "./js/app.js",
  "./js/fitText.js",
  "./js/api.js",
  "./js/player.js",
  "./js/showMode.js",
  "./js/waveform.js",
  "./js/analyzeWorker.js",
  "./js/settings.js",
  "./js/numberDrag.js",
  "./js/modView.js",
  "./js/audio/index.js",
  "./js/audio/pipeline.js",
  "./js/audio/dsp/measure.js",
  "./js/audio/dsp/gain.js",
  "./js/audio/dsp/wav.js",
  "./js/audio/modules/normalizer.js",
  "./js/audio/modules/backgroundBed.js",
  "./js/audio/modules/compressor.js",
  "./js/audio/modules/eq.js",
  "./js/audio/modules/modCurve.js",
  "./js/audio/live/backgroundChain.js",
  "./js/audio/live/normalizeLive.js",
  "./js/audio/live/normalizeChain.js",
  "./manifest.webmanifest",
  "./icons/icon-192.png",
  "./icons/icon-512.png",
  "./fonts/poppins-400.woff2",
  "./fonts/poppins-500.woff2",
  "./fonts/poppins-600.woff2",
  "./fonts/poppins-700.woff2",
];

self.addEventListener("install", (event) => {
  event.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(ASSETS)));
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();
      await Promise.all(keys.map((key) => caches.delete(key)));
      await self.clients.claim();
      const windows = await self.clients.matchAll({ type: "window" });
      await Promise.all(windows.map((client) => client.navigate(client.url)));
    })()
  );
});

self.addEventListener("fetch", (event) => {
  const request = event.request;
  if (request.method !== "GET") return;
  event.respondWith(
    fetch(request)
      .then((response) => {
        if (response.ok) {
          const copy = response.clone();
          caches.open(CACHE).then((cache) => cache.put(request, copy));
        }
        return response;
      })
      .catch(() => caches.match(request).then((cached) => cached || caches.match("./index.html")))
  );
});
