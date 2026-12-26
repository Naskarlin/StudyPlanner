// Saves the app files, so the planner opens without a network.
// Change the version after editing any file.
const CACHE = "study-planner-v2";
const FILES = ["./", "index.html", "style.css", "manifest.webmanifest", "app.js", "db.js", "logic.js",
  "icon-192.png", "icon-512.png",
  "figtree-latin-wght-normal.woff2", "figtree-latin-ext-wght-normal.woff2"];

self.addEventListener("install", event =>
  event.waitUntil(caches.open(CACHE).then(cache => cache.addAll(FILES)).then(() => self.skipWaiting())));

self.addEventListener("activate", event =>
  event.waitUntil(caches.keys()
    .then(names => Promise.all(names.filter(n => n.startsWith("study-planner-") && n !== CACHE).map(n => caches.delete(n))))
    .then(() => self.clients.claim())));

self.addEventListener("fetch", event => {
  if (event.request.method === "GET")
    event.respondWith(caches.match(event.request).then(saved => saved || fetch(event.request)));
});
