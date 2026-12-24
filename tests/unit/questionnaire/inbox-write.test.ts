import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

type Inbox = typeof import("../../../src/questionnaire/inbox");
type Reply = (signal?: AbortSignal | null) => Response | Promise<Response>;

const NOW = new Date("2027-01-10T14:10:00Z");
const TREE = "/git/trees/inbox";
let inbox: Inbox;
let saved: string[];
let writes: number;
let calls: number;
/** What GitHub answers to a write, or null to behave as a branch. */
let onWrite: Reply | null;
let onList: Reply;
let writeMs: number;

/** GitHub takes the request and says nothing until the other side gives up. */
const silence: Reply = (signal) =>
  new Promise((_, reject) =>
    signal?.addEventListener("abort", () => reject(signal.reason)),
  );

/** One branch: a write that began before another one ended finds it moved, and is refused. */
async function github(url: string | URL | Request, init?: RequestInit) {
  calls += 1;
  if (String(url).includes(TREE)) return onList(init?.signal);
  writes += 1;
  const head = saved.length;
  await new Promise((done) => setTimeout(done, writeMs));
  if (onWrite) return onWrite(init?.signal);
  if (head !== saved.length) return new Response(null, { status: 409 });
  saved.push(String(url));
  expect(init?.method).toBe("PUT");
  return new Response(null, { status: 201 });
}

const send = (id = "one") =>
  inbox.writeInbox({ folder: "questionnaire", id, answer: {}, code: id });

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
  onWrite = null;
  onList = () => Response.json({ truncated: false, tree: [] });
  writeMs = 700;
  vi.resetModules();
  inbox = await import("../../../src/questionnaire/inbox");
});

afterEach(() => {
  vi.useRealTimers();
  vi.restoreAllMocks();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
});

describe("answers sent at the same time", () => {
  it("are all saved, once each", async () => {
    const ids = ["a", "b", "c", "d", "e"];
    const answers = await Promise.all(ids.map((id) => answerOf(send(id))));
    expect(answers.map(({ status }) => status)).toEqual(ids.map(() => 201));
    expect(answers.map(({ text }) => JSON.parse(text).code)).toEqual(ids);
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

  it("to the write does not either, and the write is not repeated", async () => {
    onWrite = silence;
    const { status, took } = await answerOf(send());
    expect(status).toBe(502);
    expect(took).toBe(writeMs + 5000);
    expect(writes).toBe(1);
  });

  it("gets the whole time again in each try", async () => {
    writeMs = 4000;
    const refusals = [409, 201];
    onWrite = () => new Response(null, { status: refusals.shift() });
    expect((await answerOf(send())).status).toBe(201);
    expect(writes).toBe(2);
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
    onList = () => lists.shift()!();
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
