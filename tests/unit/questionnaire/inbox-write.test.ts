import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Inbox = typeof import("../../../src/questionnaire/inbox");
type Reply = (
  signal: AbortSignal | null | undefined,
  url: string,
) => Response | Promise<Response>;
type Sent = { url: string; init?: RequestInit };

const NOW = new Date("2027-01-10T14:10:00Z");
const TREE = "/git/trees/inbox";
const LOGS = ["log", "info", "warn", "error", "debug"] as const;
let inbox: Inbox;
let saved: string[];
let writes: number;
let calls: number;
let requests: Sent[];
/** What GitHub answers to a write, or null to behave as a branch. */
let onWrite: Reply | null;
let onList: Reply;
/** The same for the question whether a file is there. */
let onCheck: Reply | null;
let writeMs: number;

/** GitHub takes the request and says nothing until the other side gives up. */
const silence: Reply = (signal) =>
  new Promise((_, reject) =>
    signal?.addEventListener("abort", () => reject(signal.reason)),
  );

/** Only the first write goes unanswered; `lands` is when its file appears, if it does. */
function silentOnce(lands?: number) {
  onWrite = (signal, url) => {
    onWrite = null;
    // A place holds one file: a late write that finds it taken is refused.
    const land = () => saved.includes(url) || saved.push(url);
    if (lands !== undefined) setTimeout(land, lands - writeMs);
    return silence(signal, url);
  };
}

/** One branch: a write that began before another one ended finds it moved, and is refused. */
async function github(input: string | URL | Request, init?: RequestInit) {
  const url = String(input);
  calls += 1;
  requests.push({ url, init });
  if (url.includes(TREE)) return onList(init?.signal, url);
  if (init?.method !== "PUT") {
    const [file, query] = url.split("?");
    expect(query).toBe("ref=inbox");
    if (onCheck) return onCheck(init?.signal, url);
    return new Response(null, { status: saved.includes(file) ? 200 : 404 });
  }
  writes += 1;
  const head = saved.length;
  await new Promise((done) => setTimeout(done, writeMs));
  if (onWrite) return onWrite(init.signal, url);
  if (saved.includes(url)) return new Response(null, { status: 422 });
  if (head !== saved.length) return new Response(null, { status: 409 });
  saved.push(url);
  return new Response(null, { status: 201 });
}

const codeOf = (id: string) => `code-of-${id}`;
const send = (id = "one") =>
  inbox.writeInbox({
    folder: "questionnaire",
    id,
    answer: {},
    code: codeOf(id),
  });

/** Lets half a minute go by, and tells the answer and how long it took. */
async function answerOf(sending: Promise<Response>) {
  const start = Date.now();
  let answer: { response: Response; took: number } | undefined;
  void sending.then((response) => {
    answer = { response, took: Date.now() - start };
  });
  await vi.advanceTimersByTimeAsync(30_000);
  if (!answer) throw new Error("no answer in 30 seconds");
  const { response, took } = answer;
  return { status: response.status, text: await response.text(), took };
}

beforeEach(async () => {
  vi.useFakeTimers({ now: NOW });
  vi.stubEnv("GRADEAR_INBOX_TOKEN", "test-only");
  vi.stubGlobal("fetch", github);
  // The real one does not follow the fake clock.
  vi.spyOn(AbortSignal, "timeout").mockImplementation((ms) => {
    const controller = new AbortController();
    setTimeout(() => controller.abort(new Error("timeout")), ms);
    return controller.signal;
  });
  saved = [];
  writes = 0;
  calls = 0;
  requests = [];
  onWrite = null;
  onCheck = null;
  onList = () => Response.json({ truncated: false, tree: [] });
  writeMs = 700;
  for (const method of LOGS)
    vi.spyOn(console, method).mockImplementation(() => {});
  vi.resetModules();
  inbox = await import("../../../src/questionnaire/inbox");
});

afterEach(() => {
  vi.useRealTimers();
  try {
    for (const method of LOGS) expect(console[method]).not.toHaveBeenCalled();
  } finally {
    vi.restoreAllMocks();
  }
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("answers sent at the same time", () => {
  it("are all saved, once each", async () => {
    const ids = ["a", "b", "c", "d", "e"];
    const answers = await Promise.all(ids.map((id) => answerOf(send(id))));
    expect(answers.map(({ status }) => status)).toEqual(ids.map(() => 201));
    expect(answers.map(({ text }) => JSON.parse(text).code)).toEqual(
      ids.map(codeOf),
    );
    expect(new Set(saved).size).toBe(5);
    expect(saved).toHaveLength(5);
  });

  it("give up after five tries when GitHub always refuses", async () => {
    onWrite = () => new Response(null, { status: 409 });
    expect((await answerOf(send())).status).toBe(502);
    expect(writes).toBe(5);
  });

  it("stop trying when the time is over, even with tries left", async () => {
    onWrite = () => new Response(null, { status: 409 });
    writeMs = 3000;
    const { status, took } = await answerOf(send());
    expect(status).toBe(502);
    expect(writes).toBe(3);
    expect(took).toBeLessThan(10_000);
  });

  it.each([422, 500, 502])("are not tried again on a %s", async (status) => {
    onWrite = () => new Response(null, { status });
    expect((await answerOf(send())).status).toBe(502);
    expect(writes).toBe(1);
  });
});

describe("a GitHub that does not answer", () => {
  it("to the count does not keep the person waiting", async () => {
    onList = silence;
    const { status, took } = await answerOf(send());
    expect(status).toBe(502);
    expect(took).toBe(5000);
    expect(writes).toBe(0);
  });

  it("gets the whole time again in each try", async () => {
    writeMs = 4000;
    const refusals = [409, 201];
    onWrite = () => new Response(null, { status: refusals.shift() });
    expect((await answerOf(send())).status).toBe(201);
    expect(writes).toBe(2);
  });
});

describe("a write without an answer in time", () => {
  const sure = JSON.stringify({ code: codeOf("one") });

  it("that GitHub did save is a success, with the code of that answer", async () => {
    silentOnce(4000);
    const { status, text } = await answerOf(send());
    expect(status).toBe(201);
    expect(text).toBe(sure);
    expect(writes).toBe(1);
    expect(saved).toHaveLength(1);
  });

  it("that GitHub did not save is tried again in the same place", async () => {
    silentOnce();
    const { status, text } = await answerOf(send());
    expect(status).toBe(201);
    expect(text).toBe(sure);
    const places = requests
      .filter(({ init }) => init?.method === "PUT")
      .map(({ url }) => url);
    expect(places).toHaveLength(2);
    expect(new Set(places)).toEqual(new Set(saved));
  });

  it.each([5200, 5900])(
    "that GitHub saves late, after %i ms, is not saved twice",
    async (lands) => {
      silentOnce(lands);
      const { status, text } = await answerOf(send());
      expect(status).toBe(201);
      expect(text).toBe(sure);
      expect(saved).toHaveLength(1);
    },
  );

  it.each<[string, Reply]>([
    ["does not answer", silence],
    ["fails", () => new Response(null, { status: 500 })],
    ["is refused", () => new Response(null, { status: 403 })],
  ])(
    "may have been saved when the question about it %s, and is not repeated",
    async (_name, reply) => {
      silentOnce();
      onCheck = reply;
      const { status, text, took } = await answerOf(send());
      expect(status).toBe(202);
      expect(text).toBe(sure);
      expect(writes).toBe(1);
      expect(took).toBeLessThanOrEqual(10_000);
    },
  );

  it("may have been saved when no try is answered, and the wait has an end", async () => {
    onWrite = silence;
    const { status, took } = await answerOf(send());
    expect(status).toBe(202);
    expect(writes).toBe(2);
    expect(took).toBeLessThan(15_000);
  });

  it("asks nothing more once GitHub says its limit was reached", async () => {
    silentOnce();
    onCheck = () => new Response(null, { status: 429 });
    expect((await answerOf(send())).status).toBe(202);
    calls = 0;
    expect((await answerOf(send("two"))).status).toBe(429);
    expect(calls).toBe(0);
  });

  it("may have been saved even when the next try meets the limit", async () => {
    const replies: Reply[] = [
      silence,
      () => new Response(null, { status: 429 }),
    ];
    onWrite = (...asked) => replies.shift()!(...asked);
    expect((await answerOf(send())).status).toBe(202);
    expect(writes).toBe(2);
  });

  it("of a deletion can simply be asked again, since it erases the same answer", async () => {
    onWrite = silence;
    const deletion = {
      folder: "deletions",
      id: "one",
      deleteHash: "h",
    } as const;
    expect((await answerOf(inbox.writeInbox(deletion))).status).toBe(502);
  });

  it("never takes the code of the person to GitHub", async () => {
    silentOnce();
    await answerOf(send());
    for (const { url, init } of requests) {
      expect(url).not.toContain(codeOf("one"));
      const { content = "" } = init?.body ? JSON.parse(String(init.body)) : {};
      expect(Buffer.from(content, "base64").toString()).not.toContain(
        codeOf("one"),
      );
    }
  });
});

describe("the limit of GitHub", () => {
  const seconds = NOW.getTime() / 1000;
  const limits: [string, number, Reply][] = [
    ["a 429", 60, () => new Response(null, { status: 429 })],
    [
      "a 403 that says how long to wait",
      120,
      () =>
        new Response(null, { status: 403, headers: { "retry-after": "120" } }),
    ],
    [
      "a 403 with no requests left",
      900,
      () =>
        new Response(null, {
          status: 403,
          headers: {
            "x-ratelimit-remaining": "0",
            "x-ratelimit-reset": String(seconds + 900),
          },
        }),
    ],
    [
      "a 403 that only names the limit",
      60,
      () =>
        Response.json(
          { message: "You have exceeded a secondary rate limit." },
          { status: 403 },
        ),
    ],
  ];

  it.each(limits)(
    "%s is not tried again, and the person is asked to come back later",
    async (_name, _wait, reply) => {
      onWrite = reply;
      const { status, text } = await answerOf(send());
      expect(status).toBe(429);
      expect(text).toContain("Tente de novo mais tarde.");
      expect(writes).toBe(1);
    },
  );

  it.each(limits)(
    "after %s nobody asks GitHub again for %i seconds",
    async (_name, wait, reply) => {
      onList = reply;
      expect((await send()).status).toBe(429);
      expect(calls).toBe(1);
      vi.setSystemTime(NOW.getTime() + wait * 1000 - 1);
      expect((await send("two")).status).toBe(429);
      expect(calls).toBe(1);
      onList = () => Response.json({ truncated: false, tree: [] });
      vi.setSystemTime(NOW.getTime() + wait * 1000);
      expect((await answerOf(send("three"))).status).toBe(201);
    },
  );

  it("also stops the answer that was still trying", async () => {
    onWrite = () => new Response(null, { status: 409 });
    const trying = answerOf(send());
    await vi.advanceTimersByTimeAsync(0);
    onList = () => new Response(null, { status: 429 });
    expect((await send("two")).status).toBe(429);
    expect((await trying).status).toBe(429);
    expect(writes).toBe(1);
  });

  it("is never cut short by a shorter one that arrives later", async () => {
    const waits = ["900", "1"];
    onWrite = () =>
      new Response(null, {
        status: 429,
        headers: { "retry-after": waits.shift() ?? "" },
      });
    const both = [send("one"), send("two")].map(answerOf);
    for (const { status } of await Promise.all(both)) expect(status).toBe(429);
    expect(writes).toBe(2);
    calls = 0;
    vi.setSystemTime(NOW.getTime() + 899_000);
    expect((await answerOf(send("three"))).status).toBe(429);
    expect(calls).toBe(0);
  });

  it("reached while the answers were being counted stops the write", async () => {
    const lists: Reply[] = [
      () =>
        new Promise((done) =>
          setTimeout(
            () => done(Response.json({ truncated: false, tree: [] })),
            1000,
          ),
        ),
      () => new Response(null, { status: 429 }),
    ];
    onList = (...asked) => lists.shift()!(...asked);
    const [slow, refused] = await Promise.all(
      [send("one"), send("two")].map(answerOf),
    );
    expect(refused.status).toBe(429);
    expect(slow.status).toBe(429);
    expect(writes).toBe(0);
  });

  it("is not blamed for a 403 of a refused token", async () => {
    onWrite = () =>
      Response.json({ message: "Resource not accessible" }, { status: 403 });
    expect((await answerOf(send())).status).toBe(502);
    onWrite = null;
    expect((await answerOf(send("two"))).status).toBe(201);
  });
});
