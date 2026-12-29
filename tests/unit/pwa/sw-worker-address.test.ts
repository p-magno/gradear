import { readFileSync } from "node:fs";
import { runInNewContext } from "node:vm";
import { beforeEach, describe, expect, it } from "vitest";

const ORIGIN = "https://gradear.test";
const FILE = `${ORIGIN}/_next/static/chunks/turbopack-worker-a1.js`;

type Handler = (event: {
  request: { url: string; method: string; mode: string };
  respondWith(answer: Promise<Response>): void;
}) => void;

let kept: Response;
let answerTo: Handler;

/** What the cache gives back: an answer that knows the address it was downloaded from. */
function downloadedFrom(address: string) {
  const response = new Response("the script", {
    status: 200,
    statusText: "Fine",
    headers: { "content-type": "application/javascript" },
  });
  Object.defineProperty(response, "url", { value: address });
  return response;
}

async function ask(url: string): Promise<Response> {
  let answer: Promise<Response> | undefined;
  answerTo({
    request: { url, method: "GET", mode: "same-origin" },
    respondWith: (given) => (answer = given),
  });
  if (!answer) throw new Error("the service worker left it to the browser");
  return answer;
}

beforeEach(() => {
  kept = downloadedFrom(FILE);
  runInNewContext(readFileSync("scripts/sw.js", "utf8"), {
    self: {
      location: { origin: ORIGIN },
      GRADEAR_BUILD: "b1",
      GRADEAR_PICTURES: "p1",
      addEventListener: (name: string, run: Handler) => {
        if (name === "fetch") answerTo = run;
      },
    },
    caches: { open: async () => ({ match: async () => kept }) },
    fetch: () => Promise.reject(new TypeError("offline")),
    URL,
    Response,
  });
});

describe("a kept file asked for with a # in its address", () => {
  // The search starts at turbopack-worker-*.js#params=…, and a worker reads its own address. The
  // browser gives it the one inside the answer when there is one, and that one has no #, or has
  // the # of the build before.
  it("comes without an address of its own, so the worker gets the one that was asked for", async () => {
    const answer = await ask(`${FILE}#params=${encodeURIComponent("[[]]")}`);
    expect(answer.url).toBe("");
  });

  it("is still the same file", async () => {
    const answer = await ask(`${FILE}#params=1`);
    expect(await answer.text()).toBe("the script");
    expect(answer.status).toBe(200);
    expect(answer.statusText).toBe("Fine");
    expect(answer.headers.get("content-type")).toBe("application/javascript");
  });

  it("is handed over untouched when there is no #, so the browser reuses what it compiled", async () => {
    expect(await ask(FILE)).toBe(kept);
  });
});
