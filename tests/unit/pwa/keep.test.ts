import { describe, expect, it, vi } from "vitest";
import {
  keepLoaded,
  loadedFiles,
  warmPlanner,
  warmthIn,
} from "../../../src/pwa/keep";

const ORIGIN = "https://gradear.test";

describe("loadedFiles", () => {
  it("keeps only this site's hashed files, fonts, pictures and term data", () => {
    const names = [
      `${ORIGIN}/_next/static/chunks/a.js`,
      `${ORIGIN}/_next/static/media/f.woff2`,
      `${ORIGIN}/data/term.json`,
      `${ORIGIN}/data/term.json?x=1`,
      `${ORIGIN}/data/curricula.json`,
      `${ORIGIN}/scenery/cerrado-day.webp`,
      `${ORIGIN}/icons/icon-192.png`,
      `${ORIGIN}/brand/calendar.png`,
      `${ORIGIN}/data/other.json`,
      `${ORIGIN}/api/health`,
      `${ORIGIN}/`,
      "https://fonts.example/_next/static/chunks/b.js",
      `${ORIGIN}/_next/image?url=x`,
    ];
    expect(
      loadedFiles(
        names.map((name) => ({ name })),
        ORIGIN,
      ),
    ).toEqual([
      `${ORIGIN}/_next/static/chunks/a.js`,
      `${ORIGIN}/_next/static/media/f.woff2`,
      `${ORIGIN}/data/term.json`,
      `${ORIGIN}/data/term.json?x=1`,
      `${ORIGIN}/data/curricula.json`,
      `${ORIGIN}/scenery/cerrado-day.webp`,
      `${ORIGIN}/icons/icon-192.png`,
      `${ORIGIN}/brand/calendar.png`,
    ]);
  });

  it("keeps nothing whose path only resembles one of those", () => {
    const entries = [
      { name: `${ORIGIN}/old/data/term.json` },
      { name: `${ORIGIN}/data/term.json.map` },
    ];
    expect(loadedFiles(entries, ORIGIN)).toEqual([]);
  });

  it("lists a file once", () => {
    const entry = { name: `${ORIGIN}/_next/static/chunks/a.js` };
    expect(loadedFiles([entry, entry], ORIGIN)).toHaveLength(1);
  });
});

function fakeWorker(reply: "plan" | "error" | "silent") {
  const worker = {
    onmessage: null as null | (() => void),
    onerror: null as null | (() => void),
    postMessage: vi.fn((...[,]: [unknown?]) => {
      if (reply === "plan") worker.onmessage?.();
      if (reply === "error") worker.onerror?.();
    }),
    terminate: vi.fn(),
  };
  return worker;
}

describe("warmPlanner", () => {
  it.each(["plan", "error"] as const)(
    "starts the planner worker once, so its files are kept, and ends it (%s)",
    async (reply) => {
      const worker = fakeWorker(reply);
      await warmPlanner(() => worker as unknown as Worker);
      expect(worker.postMessage).toHaveBeenCalledTimes(1);
      expect(worker.postMessage.mock.calls[0][0]).toMatchObject({
        candidates: [],
        required: [],
      });
      expect(worker.terminate).toHaveBeenCalledTimes(1);
    },
  );
});

function fakeWarmth(done: boolean) {
  return {
    warmed: vi.fn(async () => done),
    markWarmed: vi.fn(async () => undefined),
  };
}

describe("keepLoaded", () => {
  const entry = [{ name: `${ORIGIN}/_next/static/chunks/a.js` }];

  it("tells the service worker what the page loaded, then warms the planner and marks it", async () => {
    const order: string[] = [];
    const worker = {
      postMessage: vi.fn((message: { type: string }) =>
        order.push(`post:${message.type}`),
      ),
    };
    const warmth = fakeWarmth(false);
    warmth.markWarmed.mockImplementation(async () => void order.push("mark"));
    await keepLoaded(
      worker,
      entry,
      ORIGIN,
      warmth,
      async () => void order.push("warm"),
    );
    expect(worker.postMessage).toHaveBeenCalledWith({
      type: "keep",
      urls: [`${ORIGIN}/_next/static/chunks/a.js`],
    });
    expect(order).toEqual(["post:keep", "warm", "mark"]);
  });

  it("does not start the planner again when its files are already kept", async () => {
    const warm = vi.fn(async () => undefined);
    const warmth = fakeWarmth(true);
    await keepLoaded({ postMessage: vi.fn() }, entry, ORIGIN, warmth, warm);
    expect(warm).not.toHaveBeenCalled();
    expect(warmth.markWarmed).not.toHaveBeenCalled();
  });
});

describe("warmthIn", () => {
  function fakeCacheApi(names: string[]) {
    const stores = new Map(
      names.map((name) => [name, new Map<string, string>()]),
    );
    return {
      stores,
      api: {
        keys: async () => [...stores.keys()],
        open: async (name: string) => {
          const store = stores.get(name);
          return {
            match: async (url: string) => store?.get(url),
            put: async (url: string, response: string) => {
              store?.set(url, response);
            },
          };
        },
      },
    };
  }

  it("is warm only after it was marked in the cache of the current build", async () => {
    const { api, stores } = fakeCacheApi(["somebody-else", "gradear-b1"]);
    const warmth = warmthIn(api as unknown as CacheStorage);
    expect(await warmth.warmed()).toBe(false);
    await warmth.markWarmed();
    expect(await warmth.warmed()).toBe(true);
    expect(stores.get("somebody-else")?.size).toBe(0);
  });

  it("marks the build it began with, even when an update takes over meanwhile", async () => {
    const { api, stores } = fakeCacheApi(["gradear-b1"]);
    const old = stores.get("gradear-b1");
    const warmth = warmthIn(api as unknown as CacheStorage);
    expect(await warmth.warmed()).toBe(false);
    stores.delete("gradear-b1");
    stores.set("gradear-b2", new Map());
    await warmth.markWarmed();
    expect(stores.get("gradear-b2")?.size).toBe(0);
    expect(old?.size).toBe(1);
  });

  it("is not warm, and marks nothing, when no cache of ours exists yet", async () => {
    const { api } = fakeCacheApi(["somebody-else"]);
    const warmth = warmthIn(api as unknown as CacheStorage);
    expect(await warmth.warmed()).toBe(false);
    await expect(warmth.markWarmed()).resolves.toBeUndefined();
  });
});
