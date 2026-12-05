// App shell only (ADR-006). Only paths in SHELL are ever intercepted or cached; videos, captions, posters and anything else pass through.
const PREFIX = "r12-shell-";
const CACHE = PREFIX + "v9";
const SHELL = ["./", "index.html", "style.css", "tokens.css", "app.js", "player.js", "dialog.js", "icon.svg", "manifest.webmanifest",
  "icons/icon-192.png", "icons/icon-512.png", "icons/icon-maskable-512.png", "icons/apple-touch-icon.png",
  "fonts/Outfit-Variable.woff2", "fonts/DMSans-Variable.woff2",
  "data/catalog.json", "data/copy.json", "core/time.js", "core/router.js", "core/entitlements.js", "core/state.js", "core/device.js", "core/deviceActions.js", "core/store.js",
  "core/progress.js", "core/flow.js", "core/catalog.js", "core/vtt.js", "core/captions.js", "core/report.js",
  "core/home.js", "core/library.js", "core/detail.js", "core/search.js", "core/ics.js",
  "ui/kit.js", "ui/kit.css", "ui/shell.js", "ui/shell.css", "ui/reminders.js",
  "ui/home.js", "ui/home.css", "ui/newtab.js", "ui/newtab.css", "ui/categories.js", "ui/categories.css", "ui/search.js", "ui/search.css",
  "ui/foryou.js", "ui/foryou.css", "ui/detail.js", "ui/detail.css", "ui/playerchrome.js", "ui/player.css", "ui/upnext.js", "ui/upnext.css",
  "ui/episodes.js", "ui/playback.js", "ui/sheets-ep.css", "ui/report.js", "ui/share.js", "ui/sheets-rs.css",
  "ui/mylist.js", "ui/mylist.css", "ui/me.js", "ui/pages.js", "ui/launch.js", "ui/me.css"];
const path = (u) => new URL(u, self.registration.scope).pathname.toLowerCase();
const SHELL_PATHS = new Set(SHELL.map(path).concat([path("index.html")]));
const keyFor = (url) => new Request(new URL(url).origin + new URL(url).pathname);

self.addEventListener("install", (e) => e.waitUntil(caches.open(CACHE).then((c) => c.addAll(SHELL))));
// delete only this app's older shell caches, never other caches on the origin (X-3)
self.addEventListener("activate", (e) => e.waitUntil(caches.keys().then((ks) =>
  Promise.all(ks.filter((k) => k.startsWith(PREFIX) && k !== CACHE).map((k) => caches.delete(k))))));
self.addEventListener("fetch", (e) => {
  const u = new URL(e.request.url);
  if (e.request.method !== "GET" || u.origin !== location.origin || !SHELL_PATHS.has(u.pathname.toLowerCase())) return;
  const key = keyFor(e.request.url);
  e.respondWith(fetch(e.request).then((r) => { if (r.ok) { const copy = r.clone(); caches.open(CACHE).then((c) => c.put(key, copy)).catch(() => {}); } return r; })
    .catch(() => caches.match(key).then((m) => m || Response.error())));
});
