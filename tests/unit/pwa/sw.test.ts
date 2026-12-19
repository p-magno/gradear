import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { beforeEach, describe, expect, it } from "vitest";

type Handler = (event: Record<string, unknown>) => void;

const source = readFileSync("public/sw.js", "utf8");
const ORIGIN = "https://gradear.test";
const key = (input: string | { url: string }, ignoreSearch = false) => {
  const url = new URL(typeof input === "string" ? input : input.url, ORIGIN);
  return ignoreSearch ? url.origin + url.pathname : url.href;
};

function fakeCaches(
  stores: Map<string, Map<string, Response>>,
  load: (input: string) => Promise<Response>,
) {
  const open = (name: string) => {
    if (!stores.has(name)) stores.set(name, new Map());
    const store = stores.get(name) as Map<string, Response>;
    return {
      add: async (input: string) => {
        const response = await load(input);
        if (!response.ok) throw new TypeError("bad status");
        store.set(key(input), response);
      },
      put: async (request: string | { url: string }, response: Response) => {
        store.set(key(request), response);
      },
    };
  };
  return {
    open: async (name: string) => open(name),
    keys: async () => [...stores.keys()],
    delete: async (name: string) => stores.delete(name),
    match: async (
      request: string | { url: string },
      options?: { ignoreSearch?: boolean },
    ) => {
      for (const store of stores.values()) {
        for (const [stored, response] of store) {
          const same = options?.ignoreSearch
            ? key(stored, true) === key(request, true)
            : stored === key(request);
          if (same) return response.clone();
        }
      }
      return undefined;
    },
  };
}

let stores: Map<string, Map<string, Response>>;
let handlers: Record<string, Handler>;
let network: Map<string, Response | "down">;
let requested: string[];
let claimed: boolean;
let skipped: boolean;

function boot() {
  handlers = {};
  claimed = false;
  skipped = false;
  const fetchFake = async (input: string | { url: string }) => {
    const href = key(input);
    requested.push(new URL(href).pathname);
    const answer = network.get(new URL(href).pathname);
    if (!answer || answer === "down") throw new TypeError("offline");
    return answer.clone();
  };
  runInNewContext(source, {
    self: {
      location: { origin: ORIGIN },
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
    caches: fakeCaches(stores, fetchFake),
    fetch: fetchFake,
    URL,
    Promise,
  });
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
  return { response: await response, background };
}

const text = (body: string) => new Response(body, { status: 200 });
const SHELL_HTML =
  '<link href="/_next/static/css/a1.css"><script src="/_next/static/chunks/b2.js?dpl=x"></script>' +
  'self.__next_f.push(["/_next/static/chunks/c3.js"])';

beforeEach(() => {
  stores = new Map();
  requested = [];
  network = new Map<string, Response | "down">([
    ["/", text(SHELL_HTML)],
    ["/data/term.json", text('{"v":1}')],
    ["/_next/static/css/a1.css", text("css")],
    ["/_next/static/chunks/b2.js", text("b2")],
    ["/_next/static/chunks/c3.js", text("c3")],
  ]);
  boot();
});

describe("service worker lifecycle", () => {
  it("keeps the page, the term data and every hashed file the page names", async () => {
    await lifecycle("install");
    expect(skipped).toBe(true);
    const names = [...(stores.get("gradear-v1")?.keys() ?? [])]
      .map((href) => new URL(href).pathname)
      .sort();
    expect(names).toEqual([
      "/",
      "/_next/static/chunks/b2.js",
      "/_next/static/chunks/c3.js",
      "/_next/static/css/a1.css",
      "/data/term.json",
    ]);
  });

  it("still installs when one hashed file is missing", async () => {
    network.delete("/_next/static/chunks/c3.js");
    await lifecycle("install");
    expect(stores.get("gradear-v1")?.size).toBe(4);
  });

  it("fails the install when the page or the data cannot be read", async () => {
    network.set("/data/term.json", "down");
    await expect(lifecycle("install")).rejects.toThrow();
  });

  it("drops only the old Gradear caches and takes over the open pages", async () => {
    stores.set("gradear-v0", new Map());
    stores.set("gradear-v1", new Map());
    stores.set("somebody-else", new Map());
    await lifecycle("activate");
    expect([...stores.keys()].sort()).toEqual(["gradear-v1", "somebody-else"]);
    expect(claimed).toBe(true);
  });
});

describe("service worker requests", () => {
  it("serves the term data from the network and keeps the newest copy", async () => {
    const { response } = await ask("/data/term.json");
    expect(await response?.text()).toBe('{"v":1}');
    network.set("/data/term.json", text('{"v":2}'));
    expect(await (await ask("/data/term.json")).response?.text()).toBe(
      '{"v":2}',
    );
  });

  it("falls back to the kept term data when offline", async () => {
    await ask("/data/term.json");
    network.set("/data/term.json", "down");
    expect(await (await ask("/data/term.json")).response?.text()).toBe(
      '{"v":1}',
    );
  });

  it("does not keep a failed answer over a good one", async () => {
    await ask("/data/term.json");
    network.set("/data/term.json", new Response("oops", { status: 500 }));
    const { response } = await ask("/data/term.json");
    expect(response?.status).toBe(500);
    network.set("/data/term.json", "down");
    expect(await (await ask("/data/term.json")).response?.text()).toBe(
      '{"v":1}',
    );
  });

  it("fails honestly when offline and nothing was kept", async () => {
    network.set("/data/term.json", "down");
    await expect(ask("/data/term.json")).rejects.toThrow();
  });

  it("answers hashed files from the cache and refreshes them behind the scenes", async () => {
    await lifecycle("install");
    requested.length = 0;
    network.set("/_next/static/chunks/b2.js", text("b2 new"));
    const { response, background } = await ask(
      "/_next/static/chunks/b2.js?dpl=x",
    );
    expect(await response?.text()).toBe("b2");
    await Promise.all(background);
    expect(requested).toEqual(["/_next/static/chunks/b2.js"]);
    expect(
      await (await ask("/_next/static/chunks/b2.js?dpl=x")).response?.text(),
    ).toBe("b2 new");
  });

  it("fetches and keeps a hashed file it has never seen", async () => {
    const { response } = await ask("/_next/static/chunks/c3.js");
    expect(await response?.text()).toBe("c3");
    network.set("/_next/static/chunks/c3.js", "down");
    const again = await ask("/_next/static/chunks/c3.js");
    expect(await again.response?.text()).toBe("c3");
    await Promise.all(again.background);
  });

  it("opens pages from the network first and from the kept page when offline", async () => {
    const navigate = { mode: "navigate" };
    await ask("/", navigate);
    network.set("/", text("<p>new</p>"));
    expect(await (await ask("/", navigate)).response?.text()).toBe(
      "<p>new</p>",
    );
    network.set("/", "down");
    expect(await (await ask("/", navigate)).response?.text()).toBe(
      "<p>new</p>",
    );
    expect(await (await ask("/?utm=x", navigate)).response?.text()).toBe(
      "<p>new</p>",
    );
    expect(await (await ask("/privacidade", navigate)).response?.text()).toBe(
      "<p>new</p>",
    );
  });

  it("leaves everything else to the browser", async () => {
    for (const [path, extra] of [
      ["/api/health", {}],
      ["/manifest.webmanifest", {}],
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
  const kept = () =>
    [...(stores.get("gradear-v1")?.keys() ?? [])]
      .map((href) => new URL(href).pathname)
      .sort();

  it("keeps the listed files of this site, only the kinds it serves", async () => {
    network.set("/_next/static/media/f.woff2", text("font"));
    network.set("/api/health", text("{}"));
    await keep([
      `${ORIGIN}/_next/static/media/f.woff2`,
      `${ORIGIN}/data/term.json`,
      `${ORIGIN}/api/health`,
      "https://other.test/_next/static/chunks/x.js",
    ]);
    expect(kept()).toEqual(["/_next/static/media/f.woff2", "/data/term.json"]);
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

  it("ignores other messages", () => {
    expect(() => handlers.message({ data: { type: "x" } })).not.toThrow();
    expect(() => handlers.message({ data: null })).not.toThrow();
  });
});
