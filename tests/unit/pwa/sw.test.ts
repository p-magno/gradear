import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { beforeEach, describe, expect, it, vi } from "vitest";

type Handler = (event: Record<string, unknown>) => void;
type Store = Map<string, Response>;

const source = readFileSync("scripts/sw.js", "utf8");
const ORIGIN = "https://gradear.test";
const BUILD = "b1";
const CURRENT = `gradear-${BUILD}`;
const PICTURES = "pictures-p1";
const key = (input: string | { url: string }, ignoreSearch = false) => {
  const url = new URL(typeof input === "string" ? input : input.url, ORIGIN);
  return ignoreSearch ? url.origin + url.pathname : url.href;
};

function lookup(
  store: Store,
  request: string | { url: string },
  options?: { ignoreSearch?: boolean },
) {
  for (const [stored, response] of store) {
    const same = options?.ignoreSearch
      ? key(stored, true) === key(request, true)
      : stored === key(request);
    if (same) return response.clone();
  }
  return undefined;
}

let stores: Map<string, Store>;
let handlers: Record<string, Handler>;
let network: Map<string, Response | "down">;
/** What the browser itself holds and gives when nobody asks it to check. */
let browserCache: Map<string, Response>;
let requested: string[];
let modes: Record<string, string | undefined>;
let claimed: boolean;
let skipped: boolean;
let writesFail: boolean;

function fakeCaches(load: (input: string) => Promise<Response>) {
  const open = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name) as Store;
    const put = async (request: string | { url: string }, r: Response) => {
      if (writesFail) throw new Error("QuotaExceededError");
      store.set(key(request), r);
    };
    return {
      put,
      add: async (input: string) => {
        const response = await load(input);
        if (!response.ok) throw new TypeError("bad status");
        await put(input, response);
      },
      match: async (
        request: string | { url: string },
        options?: { ignoreSearch?: boolean },
      ) => lookup(store, request, options),
    };
  };
  return {
    open: async (name: string) => open(name),
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    match: async (request: string | { url: string }) =>
      [...stores.values()]
        .map((store) => lookup(store, request))
        .find((response) => response),
  };
}

function boot(build = BUILD) {
  handlers = {};
  claimed = false;
  skipped = false;
  const fetchFake = async (
    input: string | { url: string },
    init?: { cache?: string },
  ) => {
    const path = new URL(key(input)).pathname;
    const held = browserCache.get(path);
    if (held && !init?.cache) return held.clone();
    requested.push(path);
    modes[path] = init?.cache;
    const answer = network.get(path);
    if (!answer || answer === "down") throw new TypeError("offline");
    return answer.clone();
  };
  const context = {
    self: {
      location: { origin: ORIGIN },
      GRADEAR_BUILD: build,
      GRADEAR_PICTURES: "p1",
      addEventListener: (name: string, run: Handler) => {
        handlers[name] = run;
      },
      skipWaiting: async () => {
        skipped = true;
      },
      clients: {
        claim: async () => {
          claimed = true;
        },
      },
    },
    caches: fakeCaches(fetchFake),
    fetch: fetchFake,
    console: { error: vi.fn() },
    URL,
    Promise,
  };
  runInNewContext(source, context);
  return context;
}

async function lifecycle(name: "install" | "activate") {
  let work: Promise<unknown> = Promise.resolve();
  handlers[name]({ waitUntil: (p: Promise<unknown>) => (work = p) });
  await work;
}

async function ask(
  url: string,
  extra: { method?: string; mode?: string } = {},
): Promise<{ response?: Response; background: Promise<unknown>[] }> {
  let response: Promise<Response> | undefined;
  const background: Promise<unknown>[] = [];
  handlers.fetch({
    request: { url: ORIGIN + url, method: "GET", mode: "cors", ...extra },
    respondWith: (p: Promise<Response>) => (response = p),
    waitUntil: (p: Promise<unknown>) => background.push(p),
  });
  const answer = await response;
  await Promise.all(background);
  return { response: answer, background };
}

const text = (body: string) => new Response(body, { status: 200 });
/** An error page that a server answers as if it were the file. */
const wrong = () =>
  new Response("<p>error</p>", {
    headers: { "content-type": "text/html; charset=utf-8" },
  });
const SHELL_HTML =
  '<link href="/_next/static/css/a1.css"><script src="/_next/static/chunks/b2.js?dpl=x"></script>' +
  '<script src="/_next/static/chunks/old-browsers.js" noModule=""></script>' +
  'self.__next_f.push(["/_next/static/chunks/c3.js"])';
const kept = (name = CURRENT) =>
  [...(stores.get(name)?.keys() ?? [])]
    .map((href) => new URL(href).pathname)
    .sort();
const body = async (store: string, path: string) =>
  stores.get(store)?.get(key(path))?.text();
const navigate = { mode: "navigate" };

beforeEach(() => {
  stores = new Map();
  requested = [];
  modes = {};
  browserCache = new Map();
  writesFail = false;
  network = new Map<string, Response | "down">([
    ["/", text(SHELL_HTML)],
    ["/data/term.json", text('{"v":1}')],
    ["/_next/static/css/a1.css", text("css")],
    ["/_next/static/chunks/b2.js", text("b2")],
    ["/_next/static/chunks/c3.js", text("c3")],
  ]);
  boot();
});

describe("service worker install", () => {
  it("builds a cache named after the build with the page, the data and every file the page names", async () => {
    await lifecycle("install");
    expect(skipped).toBe(true);
    expect(kept()).toEqual([
      "/",
      "/_next/static/chunks/b2.js",
      "/_next/static/chunks/c3.js",
      "/_next/static/css/a1.css",
      "/data/term.json",
    ]);
  });

  it("leaves out the script that only browsers without modules run", async () => {
    await lifecycle("install");
    expect(requested).not.toContain("/_next/static/chunks/old-browsers.js");
  });

  it.each([
    ["on the first visit, which may come by another page", false],
    ["in an update", true],
  ])(
    "checks the page and the data with the server %s",
    async (_n, updating) => {
      if (updating) stores.set("gradear-old", new Map());
      await lifecycle("install");
      expect(modes).toMatchObject({
        "/": "no-cache",
        "/data/term.json": "no-cache",
      });
    },
  );

  it("does not download again a hashed file the build before already kept", async () => {
    stores.set(
      "gradear-old",
      new Map([
        [key("/_next/static/css/a1.css"), text("css")],
        [key("/data/term.json"), text('{"v":0}')],
      ]),
    );
    await lifecycle("install");
    expect(requested.sort()).toEqual([
      "/",
      "/_next/static/chunks/b2.js",
      "/_next/static/chunks/c3.js",
      "/data/term.json",
    ]);
    expect(await body(CURRENT, "/_next/static/css/a1.css")).toBe("css");
    expect(await body(CURRENT, "/data/term.json")).toBe('{"v":1}');
  });

  it.each([
    ["a named file is missing", "/_next/static/chunks/c3.js"],
    ["the data cannot be read", "/data/term.json"],
  ])(
    "does not switch when %s, and leaves the old cache alone",
    async (_n, path) => {
      stores.set("gradear-old", new Map([[key("/"), text("old page")]]));
      network.set(path, new Response("no", { status: 404 }));
      await expect(lifecycle("install")).rejects.toThrow();
      expect(skipped).toBe(false);
      expect(await body("gradear-old", "/")).toBe("old page");
    },
  );

  it("does not switch when a named file is answered as a page", async () => {
    stores.set("gradear-old", new Map([[key("/"), text("old page")]]));
    network.set("/_next/static/chunks/c3.js", wrong());
    await expect(lifecycle("install")).rejects.toThrow();
    expect(skipped).toBe(false);
    expect(await body("gradear-old", "/")).toBe("old page");
  });

  it("asks again for a wrong file that the build before and the browser hold", async () => {
    const css = "/_next/static/css/a1.css";
    stores.set("gradear-old", new Map([[key(css), wrong()]]));
    browserCache.set(css, wrong());
    await lifecycle("install");
    expect(await body(CURRENT, css)).toBe("css");
  });

  it.each([404, 500])("never keeps a %s as the page", async (status) => {
    network.set("/", new Response("error", { status }));
    await expect(lifecycle("install")).rejects.toThrow();
    expect(skipped).toBe(false);
    expect(kept()).not.toContain("/");
  });

  it("fails the install when offline", async () => {
    network.set("/data/term.json", "down");
    await expect(lifecycle("install")).rejects.toThrow();
  });

  it("drops only the Gradear caches of other builds and takes over the open pages", async () => {
    stores.set("gradear-old", new Map());
    stores.set(CURRENT, new Map());
    stores.set("somebody-else", new Map());
    stores.set("pictures-p0", new Map());
    stores.set(PICTURES, new Map());
    await lifecycle("activate");
    expect([...stores.keys()].sort()).toEqual([
      CURRENT,
      PICTURES,
      "somebody-else",
    ]);
    expect(claimed).toBe(true);
  });

  it("keeps the old build's files until the new one takes over", async () => {
    stores.set("gradear-old", new Map([[key("/"), text("old page")]]));
    await lifecycle("install");
    expect(await body("gradear-old", "/")).toBe("old page");
    expect(await body(CURRENT, "/")).toBe(SHELL_HTML);
  });
});

describe("service worker requests", () => {
  it("serves the term data from the network and keeps the newest copy", async () => {
    expect(await (await ask("/data/term.json")).response?.text()).toBe(
      '{"v":1}',
    );
    network.set("/data/term.json", text('{"v":2}'));
    expect(await (await ask("/data/term.json")).response?.text()).toBe(
      '{"v":2}',
    );
    network.set("/data/term.json", "down");
    expect(await (await ask("/data/term.json")).response?.text()).toBe(
      '{"v":2}',
    );
  });

  it("serves the curricula from the network and keeps them for the next time offline", async () => {
    network.set("/data/curricula.json", text('{"c":1}'));
    expect(await (await ask("/data/curricula.json")).response?.text()).toBe(
      '{"c":1}',
    );
    network.set("/data/curricula.json", "down");
    expect(await (await ask("/data/curricula.json")).response?.text()).toBe(
      '{"c":1}',
    );
  });

  it("carries the kept curricula over to the new build, so an update does not lose the offline copy", async () => {
    stores.set(
      "gradear-old",
      new Map([[key("/data/curricula.json"), text('{"c":1}')]]),
    );
    await lifecycle("install");
    expect(await body(CURRENT, "/data/curricula.json")).toBe('{"c":1}');
    expect(await body("gradear-old", "/data/curricula.json")).toBe('{"c":1}');
  });

  it("does not carry over a page kept in the place of the curricula", async () => {
    stores.set(
      "gradear-old",
      new Map([[key("/data/curricula.json"), wrong()]]),
    );
    await lifecycle("install");
    expect(kept()).not.toContain("/data/curricula.json");
  });

  it("installs without the curricula, which only exist once the student opens them", async () => {
    await lifecycle("install");
    expect(kept()).not.toContain("/data/curricula.json");
  });

  it("does not keep a failed answer over a good one", async () => {
    await ask("/data/term.json");
    network.set("/data/term.json", new Response("oops", { status: 500 }));
    expect((await ask("/data/term.json")).response?.status).toBe(500);
    network.set("/data/term.json", "down");
    expect(await (await ask("/data/term.json")).response?.text()).toBe(
      '{"v":1}',
    );
  });

  it.each([404, 500])(
    "answers a %s page to the student but keeps the good page for offline",
    async (status) => {
      await ask("/", navigate);
      network.set("/", new Response("error", { status }));
      expect((await ask("/", navigate)).response?.status).toBe(status);
      network.set("/", "down");
      expect(await (await ask("/", navigate)).response?.text()).toBe(
        SHELL_HTML,
      );
    },
  );

  it("does not keep partial or redirected answers", async () => {
    network.set("/data/term.json", new Response("part", { status: 206 }));
    expect((await ask("/data/term.json")).response?.status).toBe(206);
    expect(kept()).toEqual([]);
  });

  it("fails honestly when offline and nothing was kept", async () => {
    network.set("/data/term.json", "down");
    await expect(ask("/data/term.json")).rejects.toThrow();
  });

  it("only looks in the cache of its own build", async () => {
    stores.set("gradear-old", new Map([[key("/data/term.json"), text("old")]]));
    network.set("/data/term.json", "down");
    await expect(ask("/data/term.json")).rejects.toThrow();
  });

  it.each([
    ["the term data", "/data/term.json", {}],
    ["a hashed file", "/_next/static/chunks/c3.js", {}],
    ["the page", "/", navigate],
  ])(
    "still answers %s from the network when the cache refuses to write",
    async (_name, path, extra) => {
      writesFail = true;
      const log = vi.spyOn(console, "error").mockImplementation(() => {});
      const { response } = await ask(path, extra);
      expect(response?.status).toBe(200);
      log.mockRestore();
    },
  );

  it("answers a kept hashed file without asking the network, since it never changes", async () => {
    await lifecycle("install");
    requested.length = 0;
    const { response, background } = await ask(
      "/_next/static/chunks/b2.js?dpl=x",
    );
    expect(await response?.text()).toBe("b2");
    expect(background).toEqual([]);
    expect(requested).toEqual([]);
  });

  it.each([
    "/scenery/day.webp",
    "/icons/icon-192.png",
    "/brand/calendar.png",
    "/sounds/harp_1.mp3",
  ])(
    "asks for the picture %s once, and keeps it apart from the build",
    async (path) => {
      network.set(path, text("picture"));
      for (let visit = 0; visit < 2; visit += 1)
        expect(await (await ask(path)).response?.text()).toBe("picture");
      expect(requested).toEqual([path]);
      expect(kept(PICTURES)).toEqual([path]);
      expect(kept()).toEqual([]);
    },
  );

  it.each([
    ["a hashed file", "/_next/static/chunks/c3.js", CURRENT],
    ["a picture", "/scenery/day.webp", PICTURES],
    ["the term data", "/data/term.json", CURRENT],
  ])("never keeps a page in the place of %s", async (_name, path, store) => {
    network.set(path, wrong());
    expect((await ask(path)).response?.status).toBe(200);
    expect(await body(store, path)).toBeUndefined();
    network.set(path, text("right"));
    expect(await (await ask(path)).response?.text()).toBe("right");
    expect(await body(store, path)).toBe("right");
  });

  it.each([
    ["hashed file", "/_next/static/chunks/c3.js", CURRENT],
    ["picture", "/scenery/day.webp", PICTURES],
  ])(
    "asks again for a wrong %s already kept, which the browser holds too",
    async (_name, path, store) => {
      stores.set(store, new Map([[key(path), wrong()]]));
      browserCache.set(path, wrong());
      network.set(path, text("right"));
      expect(await (await ask(path)).response?.text()).toBe("right");
      expect(await body(store, path)).toBe("right");
    },
  );

  it("asks once for a file that does not exist, whose answer is also a page", async () => {
    const path = "/_next/static/chunks/gone.js";
    network.set(
      path,
      new Response("<p>404</p>", {
        status: 404,
        headers: { "content-type": "text/html" },
      }),
    );
    expect((await ask(path)).response?.status).toBe(404);
    expect(requested).toEqual([path]);
  });

  it("fetches and keeps a hashed file it has never seen", async () => {
    expect(
      await (await ask("/_next/static/chunks/c3.js")).response?.text(),
    ).toBe("c3");
    network.set("/_next/static/chunks/c3.js", "down");
    expect(
      await (await ask("/_next/static/chunks/c3.js")).response?.text(),
    ).toBe("c3");
  });

  it("opens pages from the network first and from the kept page when offline", async () => {
    await ask("/", navigate);
    network.set("/", text("<p>new</p>"));
    expect(await (await ask("/", navigate)).response?.text()).toBe(
      "<p>new</p>",
    );
    network.set("/", "down");
    for (const path of ["/", "/?utm=x", "/privacidade"]) {
      expect(await (await ask(path, navigate)).response?.text()).toBe(
        "<p>new</p>",
      );
    }
  });

  it("leaves everything else to the browser", async () => {
    for (const [path, extra] of [
      ["/api/health", {}],
      ["/manifest.webmanifest", {}],
      ["/opinioes/scenery/day.webp", {}],
      ["/data/term.json", { method: "POST" }],
    ] as const) {
      expect((await ask(path, extra)).response).toBeUndefined();
    }
    let responded = false;
    handlers.fetch({
      request: { url: "https://other.test/data/term.json", method: "GET" },
      respondWith: () => (responded = true),
      waitUntil: () => undefined,
    });
    expect(responded).toBe(false);
  });
});

describe("service worker keeping what the page loaded", () => {
  const keep = async (urls: string[]) => {
    let work: Promise<unknown> = Promise.resolve();
    handlers.message({
      data: { type: "keep", urls },
      waitUntil: (p: Promise<unknown>) => (work = p),
    });
    await work;
  };

  it("keeps the listed files of this site, only the kinds it serves", async () => {
    network.set("/_next/static/media/f.woff2", text("font"));
    network.set("/api/health", text("{}"));
    await keep([
      `${ORIGIN}/_next/static/media/f.woff2`,
      `${ORIGIN}/scenery/day.webp`,
      `${ORIGIN}/data/term.json`,
      `${ORIGIN}/api/health`,
      "https://other.test/_next/static/chunks/x.js",
    ]);
    expect(kept()).toEqual(["/_next/static/media/f.woff2", "/data/term.json"]);
    expect(requested).not.toContain("/scenery/day.webp");
    expect(requested).not.toContain("/api/health");
  });

  it("does not download again what it already has, and survives a failure", async () => {
    await lifecycle("install");
    requested.length = 0;
    network.set("/_next/static/media/gone.woff2", "down");
    await keep([
      `${ORIGIN}/_next/static/css/a1.css`,
      `${ORIGIN}/_next/static/media/gone.woff2`,
    ]);
    expect(requested).toEqual(["/_next/static/media/gone.woff2"]);
  });

  it("replaces a wrong file it already has", async () => {
    const font = "/_next/static/media/f.woff2";
    stores.set(CURRENT, new Map([[key(font), wrong()]]));
    network.set(font, text("font"));
    await keep([ORIGIN + font]);
    expect(await body(CURRENT, font)).toBe("font");
  });

  it("ignores other messages", () => {
    expect(() => handlers.message({ data: { type: "x" } })).not.toThrow();
    expect(() => handlers.message({ data: null })).not.toThrow();
  });

  it("caches /data/changes.json network-first for offline use without precaching it", async () => {
    network.set("/data/changes.json", text('{"version":1,"courses":{}}'));
    await lifecycle("install");
    expect(kept()).not.toContain("/data/changes.json");
    const online = await ask("/data/changes.json");
    expect(await online.response?.text()).toBe('{"version":1,"courses":{}}');
    network.set("/data/changes.json", "down");
    const offline = await ask("/data/changes.json");
    expect(await offline.response?.text()).toBe('{"version":1,"courses":{}}');
  });
});
