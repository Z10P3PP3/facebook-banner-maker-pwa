const CACHE_NAME = "facebook-banner-maker-pwa-v2";

const ASSETS = [
  "./",
  "./index.html",
  "./manifest.webmanifest",
  "./static/style.css",
  "./static/app.js",
  "./assets/icons/app-icon.png",
  "./assets/fonts/Montserrat-Regular.ttf",
  "./assets/fonts/Montserrat-Bold.ttf",
  "./assets/fonts/Poppins-Regular.ttf",
  "./assets/fonts/Poppins-Bold.ttf",
  "./assets/fonts/Inter-Regular.ttf",
  "./assets/fonts/Inter-Bold.ttf",
  "./assets/fonts/Roboto-Regular.ttf",
  "./assets/fonts/Roboto-Bold.ttf",
  "./assets/fonts/Lato-Regular.ttf",
  "./assets/fonts/Lato-Bold.ttf",
  "./assets/fonts/Oswald-Regular.ttf",
  "./assets/fonts/Oswald-Bold.ttf",
  "./assets/fonts/PlayfairDisplay-Regular.ttf",
  "./assets/fonts/PlayfairDisplay-Bold.ttf",
  "./assets/fonts/Merriweather-Regular.ttf",
  "./assets/fonts/Merriweather-Bold.ttf"
];

self.addEventListener("install", (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME).then((cache) => cache.addAll(ASSETS)).then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((key) => key !== CACHE_NAME).map((key) => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") {
    return;
  }

  event.respondWith(
    caches.match(event.request).then((cached) => {
      if (cached) {
        return cached;
      }
      return fetch(event.request).then((response) => {
        const copy = response.clone();
        caches.open(CACHE_NAME).then((cache) => cache.put(event.request, copy));
        return response;
      });
    })
  );
});
