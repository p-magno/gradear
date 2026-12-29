// scripts/write-sw-version.mts writes this file to public/sw.js, after the names of the two caches.
const CACHE = `gradear-${self.GRADEAR_BUILD}`;
// The pictures and the sounds rarely change from one build to the next, so they stay when the build goes.
const PICTURES = `pictures-${self.GRADEAR_PICTURES}`;
const SHELL = "/";
const DATA = "/data/term.json";
// Fetched only when the student opens the choice of the degree, so it is not part of the install.
const LAZY_DATA = "/data/curricula.json";
// Small diff since the December reference list: fetched in parallel, cached for offline use.
const CHANGES_DATA = "/data/changes.json";
const isData = (pathname) =>
  pathname === DATA || pathname === LAZY_DATA || pathname === CHANGES_DATA;
const STATIC = "/_next/static/";
const HASHED = /\/_next\/static\/[^"'\\\s)]+/g;
// Only for browsers without modules, which do not run service workers either.
const OLD_BROWSERS = /<script[^>]*\snomodule\b[^>]*>/gi;
const isPicture = (pathname) =>
  /^\/(brand|icons|scenery|sounds)\//.test(pathname);

/** Only a page is HTML: a file answered as one, even with a 200, is an error page in its place. */
const isWrong = (request, response) => {
  const { pathname } = new URL(request.url ?? request, self.location.origin);
  const isFile =
    isData(pathname) || isPicture(pathname) || pathname.startsWith(STATIC);
  const type = response.headers.get("content-type") ?? "";
  return isFile && /^text\/html\b/i.test(type);
};

const good = (request, response) =>
  response.ok &&
  response.status === 200 &&
  !response.redirected &&
  !isWrong(request, response);

/** Writing is best effort: the answer from the network always reaches the page. */
async function remember(request, response, name) {
  if (!good(request, response)) return;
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
  await remember(request, response, CACHE);
  return response;
}

/** The browser may hold a wrong answer too, so the second question goes past its cache. */
async function fetchFile(request) {
  const response = await fetch(request);
  return response.ok && isWrong(request, response)
    ? fetch(request, { cache: "reload" })
    : response;
}

/** For what never changes under the same name while its cache lives. */
async function cacheFirst(request, name) {
  const kept = await (await caches.open(name)).match(request);
  if (kept && !isWrong(request, kept)) {
    // Cache keys ignore fragments. A worker reads #params from its own URL, so
    // omit the cached URL and let the browser use the requested one.
    return request.url?.includes("#") ? new Response(kept.body, kept) : kept;
  }
  const response = await fetchFile(request);
  await remember(request, response, name);
  return response;
}

function mustBeGood(file, response) {
  if (good(file, response)) return response;
  throw new Error(`HTTP ${response.status} for ${file}`);
}

/** The browser may hold an old copy, so the server is asked whether it is still the same. */
const checked = async (file) =>
  mustBeGood(file, await fetch(file, { cache: "no-cache" }));

const olderBuilds = async () =>
  (await caches.keys()).filter(
    (name) => name.startsWith("gradear-") && name !== CACHE,
  );

/** A hashed file that an older build kept is the same file. */
async function hashedFile(file) {
  const kept = await caches.match(file);
  if (kept && !isWrong(file, kept)) return kept;
  return mustBeGood(file, await fetchFile(file));
}

/** Nothing is written until the page and every file it names were downloaded. */
async function precache() {
  const page = await checked(SHELL);
  const html = (await page.clone().text()).replace(OLD_BROWSERS, "");
  const hashed = [...new Set(html.match(HASHED) ?? [])];
  const files = [DATA, ...hashed];
  const answers = await Promise.all([checked(DATA), ...hashed.map(hashedFile)]);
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
    if (kept && !isWrong(LAZY_DATA, kept)) {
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
        (isData(pathname) || pathname.startsWith(STATIC));
      if (wanted) await cacheFirst(href, CACHE);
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
  } else if (url.pathname.startsWith(STATIC)) {
    event.respondWith(cacheFirst(request, CACHE));
  } else if (isPicture(url.pathname)) {
    event.respondWith(cacheFirst(request, PICTURES));
  } else if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, { ignoreSearch: true }, SHELL));
  }
});
