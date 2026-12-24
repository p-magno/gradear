// The worker the site had until December 2026 (public/sw.js before #240): phones out there still hold it.
importScripts("/sw-version.js");

const CACHE = `gradear-${self.GRADEAR_BUILD}`;
const SHELL = "/";
const DATA = "/data/term.json";
// Fetched only when the student opens the choice of the degree, so it is not part of the install.
const LAZY_DATA = "/data/curricula.json";
const isData = (pathname) => pathname === DATA || pathname === LAZY_DATA;
const STATIC = "/_next/static/";
const HASHED = /\/_next\/static\/[^"'\\\s)]+/g;

const good = (response) =>
  response.ok && response.status === 200 && !response.redirected;

/** Writing is best effort: the answer from the network always reaches the page. */
async function remember(request, response) {
  if (!good(response)) return;
  const copy = response.clone();
  try {
    const cache = await caches.open(CACHE);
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

async function cacheFirst(event) {
  const cache = await caches.open(CACHE);
  const kept = await cache.match(event.request);
  const refresh = fetch(event.request).then(async (response) => {
    await remember(event.request, response);
    return response;
  });
  if (!kept) return refresh;
  event.waitUntil(refresh.catch(() => undefined));
  return kept;
}

async function fetchGood(file, init) {
  const response = await fetch(file, init);
  if (!good(response)) throw new Error(`HTTP ${response.status} for ${file}`);
  return response;
}

/** Nothing is written until the page and every file it names were downloaded. */
async function precache() {
  const page = await fetchGood(SHELL, { cache: "reload" });
  const html = await page.clone().text();
  const files = [DATA, ...new Set(html.match(HASHED) ?? [])];
  const answers = await Promise.all(files.map((file) => fetchGood(file)));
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
  const names = (await caches.keys()).filter(
    (name) => name.startsWith("gradear-") && name !== CACHE,
  );
  for (const name of names) {
    const kept = await (await caches.open(name)).match(LAZY_DATA);
    if (kept) {
      await (await caches.open(CACHE)).put(LAZY_DATA, kept);
      return;
    }
  }
}

async function keepListed(urls) {
  const cache = await caches.open(CACHE);
  await Promise.allSettled(
    urls.map(async (href) => {
      const url = new URL(href, self.location.origin);
      const wanted =
        url.origin === self.location.origin &&
        (isData(url.pathname) || url.pathname.startsWith(STATIC));
      if (wanted && !(await cache.match(url.href))) {
        await remember(url.href, await fetch(url.href));
      }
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

self.addEventListener("activate", (event) => {
  event.waitUntil(
    caches
      .keys()
      .then((names) =>
        Promise.all(
          names
            .filter((name) => name.startsWith("gradear-") && name !== CACHE)
            .map((name) => caches.delete(name)),
        ),
      )
      .then(() => self.clients.claim()),
  );
});

self.addEventListener("fetch", (event) => {
  const { request } = event;
  const url = new URL(request.url);
  if (request.method !== "GET" || url.origin !== self.location.origin) return;
  if (isData(url.pathname)) {
    event.respondWith(networkFirst(request));
  } else if (url.pathname.startsWith(STATIC)) {
    event.respondWith(cacheFirst(event));
  } else if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, { ignoreSearch: true }, SHELL));
  }
});
