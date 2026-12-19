import { describe, expect, it, vi } from "vitest";
import { keepLoaded, loadedFiles, warmPlanner } from "../../../src/pwa/keep";

const ORIGIN = "https://gradear.test";

describe("loadedFiles", () => {
  it("keeps only this site's hashed files, fonts and term data", () => {
    const names = [
      `${ORIGIN}/_next/static/chunks/a.js`,
      `${ORIGIN}/_next/static/media/f.woff2`,
      `${ORIGIN}/data/term.json`,
      `${ORIGIN}/data/term.json?x=1`,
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
    ]);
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

describe("keepLoaded", () => {
  it("tells the service worker what the page loaded, then warms the planner", async () => {
    const order: string[] = [];
    const worker = {
      postMessage: vi.fn((message) => order.push(`post:${message.type}`)),
    };
    await keepLoaded(
      worker,
      [{ name: `${ORIGIN}/_next/static/chunks/a.js` }],
      ORIGIN,
      async () => void order.push("warm"),
    );
    expect(worker.postMessage).toHaveBeenCalledWith({
      type: "keep",
      urls: [`${ORIGIN}/_next/static/chunks/a.js`],
    });
    expect(order).toEqual(["post:keep", "warm"]);
  });
});
