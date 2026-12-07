const VERSION = "v18";
const SHELL_CACHE = `shell-${VERSION}`;
const DATA_CACHE = "data";
const MEDIA_CACHE = "media";
const MEDIA_LIMIT = 3000;
// The in-game map tiles (about 31,000, 82 MB in all): kept once seen and across versions.
const TILE_CACHE = "tiles-gtadb-day";
const TILES = new URL("tiles/", self.location).href;
// Shorter than the page's own fetch timeouts, so the cached copy arrives before the page gives up.
const DATA_TIMEOUT = 3000;
const SOURCE = "https://fbritoferreira.github.io/gta6/";

const SHELL = [
  "./",
  "index.html",
  "manifest.webmanifest",
  "css/app.css",
  "js/main.js",
  "js/motion.js",
  "js/night.js",
  "js/reference.js",
  "js/categories.js",
  "js/coords.js",
  "js/glyphs.js",
  "js/i18n.js",
  "js/icons.js",
  "js/markdown.js",
  "js/search.js",
  "js/store.js",
  "vendor/maplibre/maplibre-gl.mjs",
  "vendor/maplibre/maplibre-gl-worker.mjs",
  "vendor/maplibre/maplibre-gl.css",
  "vendor/fx/fx.js",
  "vendor/fx/contour-lines/effect.js",
  "data/locations.json",
  "data/mapgenie.json",
  "data/reference.json",
  "icons/icon.svg",
  "icons/apple-touch-icon.png",
  "icons/icon-192.png",
  "icons/icon-512.png",
];
// Russian descriptions are cached on first use, not at install, and kept outside the versioned shell
// cache so they stay available offline after an update.
const LAZY_DATA = new URL("data/descriptions.ru.json", self.location).href;
const MAP_GENIE_MEDIA = new URL("media/mapgenie/", self.location).href;

// Category blips are listed in icons/blips/index.json, written by tools/import-blips.mjs.
async function blipUrls() {
  const res = await fetch("icons/blips/index.json", { cache: "reload" });
  if (!res.ok) throw new Error(`blips: HTTP ${res.status}`);
  return (await res.json()).map((file) => `icons/blips/${file}`);
}

self.addEventListener("install", (event) => {
  event.waitUntil(
    Promise.all([caches.open(SHELL_CACHE), blipUrls()])
      .then(([cache, blips]) => cache.addAll([...SHELL, ...blips].map((url) => new Request(url, { cache: "reload" }))))
      .then(() => self.skipWaiting()),
  );
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("shell-") && k !== SHELL_CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

// Stores an ok response; the clone is taken right away, before the page starts reading the body.
function storeOk(event, cache, request, response) {
  if (!response.ok) return;
  event.waitUntil(cache.put(request, response.clone()).catch(() => {}));
}

// App files: answer from cache at once and refresh it in the background, so an update shows on the next launch.
async function staleWhileRevalidate(event, request, cacheName = SHELL_CACHE) {
  const cache = await caches.open(cacheName);
  const cached = await cache.match(request, { ignoreSearch: true });
  const network = fetch(request, { cache: "no-cache" }).then((res) => {
    storeOk(event, cache, request, res);
    return res;
  });
  event.waitUntil(network.catch(() => {}));
  return cached ?? network.catch(() => Response.error());
}

// Location data changes as players add pins: prefer the network, but fall back to the last copy
// when it fails, answers with an error, or takes longer than DATA_TIMEOUT.
async function networkFirst(event, request) {
  const cache = await caches.open(DATA_CACHE);
  const network = fetch(request).then((res) => {
    storeOk(event, cache, request, res);
    return res;
  });
  event.waitUntil(network.catch(() => {}));
  const timeout = new Promise((resolve) => setTimeout(resolve, DATA_TIMEOUT));
  const first = await Promise.race([network, timeout]).catch(() => null);
  if (first?.ok) return first;
  const cached = await cache.match(request);
  return cached ?? network.catch(() => Response.error());
}

let mediaPuts = 0;

// Drops the oldest media entries; checks on the first put of a worker run and every 100th after.
async function trimMedia(cache) {
  if (mediaPuts++ % 100) return;
  const keys = await cache.keys();
  await Promise.all(keys.slice(0, Math.max(0, keys.length - MEDIA_LIMIT)).map((key) => cache.delete(key)));
}

// Tiles and screenshots, upstream and Map Genie's, rarely change: keep each one after its first view.
async function cacheFirst(event, request) {
  const cache = await caches.open(MEDIA_CACHE);
  const cached = await cache.match(request);
  if (cached) return cached;
  const res = await fetch(request);
  if (res.ok) event.waitUntil(cache.put(request, res.clone()).then(() => trimMedia(cache)).catch(() => {}));
  return res;
}

self.addEventListener("fetch", (event) => {
  const { request } = event;
  if (request.method !== "GET") return;
  const url = request.url;

  if (url.startsWith(SOURCE)) {
    event.respondWith(url.includes("/data/") ? networkFirst(event, request) : cacheFirst(event, request));
    return;
  }
  if (url.split("?")[0] === LAZY_DATA) {
    event.respondWith(staleWhileRevalidate(event, request, DATA_CACHE));
    return;
  }
  if (url.startsWith(TILES) && !url.endsWith("index.json")) {
    event.respondWith(
      caches.open(TILE_CACHE).then(async (cache) => {
        const cached = await cache.match(request);
        if (cached) return cached;
        const res = await fetch(request);
        if (res.ok) event.waitUntil(cache.put(request, res.clone()).catch(() => {}));
        return res;
      }),
    );
    return;
  }
  if (url.startsWith(MAP_GENIE_MEDIA)) {
    event.respondWith(cacheFirst(event, request));
    return;
  }
  if (new URL(url).origin === self.location.origin) {
    event.respondWith(staleWhileRevalidate(event, request.mode === "navigate" ? new Request("index.html") : request));
  }
});
