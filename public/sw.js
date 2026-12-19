const CACHE = "gradear-v1";
const SHELL = "/";
const DATA = "/data/term.json";
const STATIC = "/_next/static/";
const HASHED = /\/_next\/static\/[^"'\\\s)]+/g;

async function keep(request, response) {
  if (response.ok) {
    const cache = await caches.open(CACHE);
    await cache.put(request, response.clone());
  }
  return response;
}

async function networkFirst(request, options, fallback) {
  try {
    return await keep(request, await fetch(request));
  } catch (error) {
    const kept =
      (await caches.match(request, options)) ??
      (fallback && (await caches.match(fallback)));
    if (kept) return kept;
    throw error;
  }
}

async function cacheFirst(event) {
  const kept = await caches.match(event.request);
  const refresh = fetch(event.request).then((response) =>
    keep(event.request, response),
  );
  if (!kept) return refresh;
  event.waitUntil(refresh.catch(() => undefined));
  return kept;
}

async function precache() {
  const cache = await caches.open(CACHE);
  const page = await fetch(SHELL, { cache: "reload" });
  const html = await page.clone().text();
  await cache.put(SHELL, page);
  await cache.add(DATA);
  const files = [...new Set(html.match(HASHED) ?? [])];
  await Promise.allSettled(files.map((file) => cache.add(file)));
}

async function keepListed(urls) {
  const cache = await caches.open(CACHE);
  await Promise.allSettled(
    urls.map(async (href) => {
      const url = new URL(href, self.location.origin);
      const wanted =
        url.origin === self.location.origin &&
        (url.pathname === DATA || url.pathname.startsWith(STATIC));
      if (wanted && !(await caches.match(url.href))) await cache.add(url.href);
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
  event.waitUntil(precache().then(() => self.skipWaiting()));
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
  if (url.pathname === DATA) {
    event.respondWith(networkFirst(request));
  } else if (url.pathname.startsWith(STATIC)) {
    event.respondWith(cacheFirst(event));
  } else if (request.mode === "navigate") {
    event.respondWith(networkFirst(request, { ignoreSearch: true }, SHELL));
  }
});
