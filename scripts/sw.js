// scripts/write-sw-version.mts writes this file to public/sw.js, after the names of the two caches.
const CACHE = `gradear-${self.GRADEAR_BUILD}`;
// The pictures rarely change from one build to the next, so they stay when the build goes.
const PICTURES = `pictures-${self.GRADEAR_PICTURES}`;
const SHELL = "/";
const DATA = "/data/term.json";
// Fetched only when the student opens the choice of the degree, so it is not part of the install.
const LAZY_DATA = "/data/curricula.json";
const isData = (pathname) => pathname === DATA || pathname === LAZY_DATA;
const STATIC = "/_next/static/";
const HASHED = /\/_next\/static\/[^"'\\\s)]+/g;
// Only for browsers without modules, which do not run service workers either.
const OLD_BROWSERS = /<script[^>]*\snomodule\b[^>]*>/gi;
const isPicture = (pathname) => /^\/(brand|icons|scenery)\//.test(pathname);
const cacheOf = (pathname) => (isPicture(pathname) ? PICTURES : CACHE);

/**
 * On the first visit the page has just downloaded what the install asks for again, so the copy of
 * the browser is current. In an update it may be older than the build, and the network answers.
 */
let firstVisit = false;
const fresh = (init) => (firstVisit ? { cache: "force-cache" } : init);

const good = (response) =>
  response.ok && response.status === 200 && !response.redirected;

/** Writing is best effort: the answer from the network always reaches the page. */
async function remember(request, response, name = CACHE) {
  if (!good(response)) return;
  const copy = response.clone();
  try {
    const cache = await caches.open(name);
    await cache.put(request, copy);
  } catch (error) {
    console.error("service worker: could not keep a file", error.name);
  }
}

async function networkFirst(request, options, fallback) {
  let response;
  try {
    response = await fetch(request);
  } catch (error) {
    const cache = await caches.open(CACHE);
    const kept =
      (await cache.match(request, options)) ??
      (fallback && (await cache.match(fallback)));
    if (kept) return kept;
    throw error;
  }
  await remember(request, response);
  return response;
}

/** For what never changes under the same name while its cache lives. */
async function cacheFirst(request, name) {
  const kept = await (await caches.open(name)).match(request);
  if (kept) return kept;
  const response = await fetch(request);
  await remember(request, response, name);
  return response;
}

async function fetchGood(file, init) {
  const response = await fetch(file, init);
  if (!good(response)) throw new Error(`HTTP ${response.status} for ${file}`);
  return response;
}

const olderBuilds = async () =>
  (await caches.keys()).filter(
    (name) => name.startsWith("gradear-") && name !== CACHE,
  );

/** A hashed file that an older build kept is the same file. */
const hashedFile = async (file) =>
  (await caches.match(file)) ?? fetchGood(file);

/** Nothing is written until the page and every file it names were downloaded. */
async function precache() {
  firstVisit = (await olderBuilds()).length === 0;
  const page = await fetchGood(SHELL, fresh({ cache: "reload" }));
  const html = (await page.clone().text()).replace(OLD_BROWSERS, "");
  const hashed = [...new Set(html.match(HASHED) ?? [])];
  const files = [DATA, ...hashed];
  const answers = await Promise.all([
    fetchGood(DATA, fresh()),
    ...hashed.map(hashedFile),
  ]);
  try {
    const cache = await caches.open(CACHE);
    await cache.put(SHELL, page);
    await Promise.all(files.map((file, i) => cache.put(file, answers[i])));
  } catch (error) {
    await caches.delete(CACHE);
    throw error;
  }
}

/** The curricula are not part of the install: an update brings the old copy along. */
async function carryOver() {
  for (const name of await olderBuilds()) {
    const kept = await (await caches.open(name)).match(LAZY_DATA);
    if (kept) {
      await (await caches.open(CACHE)).put(LAZY_DATA, kept);
      return;
    }
  }
}

async function keepListed(urls) {
  await Promise.allSettled(
    urls.map(async (href) => {
      const { origin, pathname } = new URL(href, self.location.origin);
      const wanted =
        origin === self.location.origin &&
        (isData(pathname) ||
          isPicture(pathname) ||
          pathname.startsWith(STATIC));
      if (!wanted) return;
      const name = cacheOf(pathname);
      if (await (await caches.open(name)).match(href)) return;
      await remember(href, await fetch(href, fresh()), name);
    }),
  );
}

self.addEventListener("message", (event) => {
  const { data } = event;
  if (data?.type === "keep" && Array.isArray(data.urls)) {
    event.waitUntil(keepListed(data.urls));
  }
});

self.addEventListener("install", (event) => {
  event.waitUntil(
    precache()
      .then(() => carryOver().catch(() => undefined))
      .then(() => self.skipWaiting()),
  );
});

async function dropOldCaches() {
  const oldPictures = (await caches.keys()).filter(
    (name) => name.startsWith("pictures-") && name !== PICTURES,
  );
  const old = [...(await olderBuilds()), ...oldPictures];
  await Promise.all(old.map((name) => caches.delete(name)));
}

self.addEventListener("activate", (event) => {
  event.waitUntil(dropOldCaches().then(() => self.clients.claim()));
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (isData(url.pathname)) {
    event.respondWith(networkFirst(request));
  } else if (url.pathname.startsWith(STATIC) || isPicture(url.pathname)) {
    event.respondWith(cacheFirst(request, cacheOf(url.pathname)));
  } else if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, { ignoreSearch: true }, SHELL));
  }
});
