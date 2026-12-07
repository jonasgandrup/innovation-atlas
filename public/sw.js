// Keeps the atlas working without a connection, like an app on the Home Screen.
//   - The app's own code and icons (/_next/static, hashed): from the cache first, since they never change.
//   - Pages and the map data: from the network first, so a new version arrives as soon as it's out, and from the
//     cache when offline.
//   - Photos from Wikimedia: from the cache first, keeping the most recent few hundred.
const VERSION = "v1";
const SHELL = `atlas-shell-${VERSION}`;
const PHOTOS = `atlas-photos-${VERSION}`;
const MAX_PHOTOS = 300;

const scope = new URL(self.registration.scope);
const here = (path) => new URL(path, scope).toString();

self.addEventListener("install", (event) => {
  // the page and its data, so a second visit works offline even if the first one was cut short
  event.waitUntil(
    caches.open(SHELL).then((c) =>
      Promise.all(
        ["./", "data/innovations.json", "data/geo.json", "data/images.json", "data/places.json", "icon.svg"].map((p) =>
          c.add(here(p)).catch(() => {}),
        ),
      ),
    ),
  );
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((keys) => Promise.all(keys.filter((k) => k.startsWith("atlas-") && k !== SHELL && k !== PHOTOS).map((k) => caches.delete(k))))
      .then(() => self.clients.claim()),
  );
});

async function cacheFirst(req, name) {
  const hit = await caches.match(req);
  if (hit) return hit;
  const res = await fetch(req);
  if (res.ok || res.type === "opaque") {
    const c = await caches.open(name);
    c.put(req, res.clone()).catch(() => {});
    if (name === PHOTOS) trim(c);
  }
  return res;
}

async function networkFirst(req, fallback) {
  try {
    const res = await fetch(req);
    if (res.ok) (await caches.open(SHELL)).put(req, res.clone()).catch(() => {});
    return res;
  } catch (err) {
    const hit = (await caches.match(req, { ignoreSearch: true })) ?? (fallback && (await caches.match(fallback)));
    if (hit) return hit;
    throw err;
  }
}

let trimming = false;
async function trim(c) {
  if (trimming) return;
  trimming = true;
  try {
    const keys = await c.keys();
    for (const k of keys.slice(0, Math.max(0, keys.length - MAX_PHOTOS))) await c.delete(k);
  } finally {
    trimming = false;
  }
}

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "GET") return;
  const url = new URL(req.url);

  if (url.origin === "https://upload.wikimedia.org") {
    event.respondWith(cacheFirst(req, PHOTOS));
    return;
  }
  if (url.origin !== scope.origin || !url.pathname.startsWith(scope.pathname)) return;

  if (req.mode === "navigate") {
    // offline, a page never visited falls back to the atlas’s front page
    event.respondWith(networkFirst(req, here("./")));
  } else if (url.pathname.includes("/_next/static/")) {
    event.respondWith(cacheFirst(req, SHELL));
  } else if (url.pathname.includes("/data/") || /\.(svg|png|webmanifest)$/.test(url.pathname)) {
    event.respondWith(networkFirst(req));
  }
});
