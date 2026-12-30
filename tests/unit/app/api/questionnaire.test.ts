import { createHash } from "node:crypto";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { POST, GET } from "../../../../src/app/api/questionnaire/route";

const base =
  "https://api.github.com/repos/p-magno/gradear-dados/contents/inbox/questionnaire";
const tree =
  "https://api.github.com/repos/p-magno/gradear-dados/git/trees/inbox?recursive=1";
const origin = "https://example.org";
const valid = {
  course: "ABC123",
  professor: "Professor Test",
  term: "2026.2",
  answers: {
    teaching: 4,
    recommend: "yes",
    passEase: "easy",
    ssEase: "hard",
    fairExams: "partly",
    classEnd: "early",
    attendance: "sometimes",
    studyHours: "2to5",
    materialEnough: "no",
    tutor: "yes",
  },
};
const github = vi.fn<typeof fetch>();

function submit(input: unknown = valid, headers: Record<string, string> = {}) {
  return POST(
    new Request(origin + "/api/questionnaire", {
      method: "POST",
      headers: { "x-forwarded-for": "192.0.2.1", ...headers },
      body: typeof input === "string" ? input : JSON.stringify(input),
    }),
  );
}

beforeEach(() => {
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-01-10T14:58:32Z"));
  vi.stubEnv("GRADEAR_INBOX_TOKEN", "test-only");
  vi.stubGlobal("fetch", github.mockReset());
  for (const method of ["log", "warn", "error", "info"] as const)
    vi.spyOn(console, method).mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.unstubAllEnvs();
  try {
    for (const method of ["log", "warn", "error", "info"] as const)
      expect(console[method]).not.toHaveBeenCalled();
  } finally {
    vi.restoreAllMocks();
  }
});

it.each([
  {},
  { comment: "Ótimo", result: { status: "approved", mention: "MS" } },
  { comment: "Ótimo", origin: "open" },
])("writes only allowed fields %j", async (optional) => {
  github
    .mockResolvedValueOnce(new Response(null, { status: 404 }))
    .mockResolvedValueOnce(new Response(null, { status: 201 }));
  const response = await submit(
    {
      ...valid,
      ...optional,
      website: "",
      extra: "private",
      professor: " Professor Test ",
    },
    { Origin: origin },
  );
  expect(response.status).toBe(201);
  const data = await response.json();
  expect(data).toEqual({
    code: expect.stringMatching(/^[A-Za-z0-9_-]{16,32}$/),
  });
  expect(github).toHaveBeenCalledTimes(2);
  const [[url, get], [path, put]] = github.mock.calls;
  expect(url).toBe(tree);
  expect(get?.method).toBe("GET");
  for (const init of [get, put])
    expect(new Headers(init?.headers).get("Authorization")).toBe(
      "Bearer test-only",
    );
  expect(put?.method).toBe("PUT");
  const payload = JSON.parse(String(put?.body));
  expect(payload).toEqual({
    message: "chore(inbox): questionnaire answer",
    branch: "inbox",
    content: expect.any(String),
  });
  const raw = Buffer.from(payload.content, "base64").toString();
  expect(raw).not.toContain(data.code);
  const file = JSON.parse(raw);
  expect(file).toStrictEqual({
    ...valid,
    ...optional,
    schemaVersion: 1,
    id: expect.stringMatching(
      /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/,
    ),
    receivedAt: "2027-01-10T14",
    deleteHash: createHash("sha256").update(data.code).digest("hex"),
  });
  expect(path).toBe(base + "/2027011014-" + file.id + ".json");
});

it.each([
  { course: "abc123" },
  { course: ["ABC123"] },
  { term: "2026.3" },
  { term: ["2026.2"] },
  { term: "x2026.2" },
  { term: "2026.21" },
  { course: "xx-ABC123" },
  { course: "ABC12345" },
  { professor: 5 },
  { professor: "  " },
  { professor: "a".repeat(121) },
  { answers: {} },
  { comment: "x".repeat(1001) },
  { result: { status: "other", mention: "SS" } },
  { result: { status: "failed", mention: "X" } },
  { result: null },
  { origin: "transcript" },
  { origin: null },
  { origin: "open", result: { status: "approved", mention: "MS" } },
])("rejects invalid field %#", async (patch) => {
  expect((await submit({ ...valid, ...patch })).status).toBe(400);
  expect(github).not.toHaveBeenCalled();
});

it("rejects malformed input and foreign origins and ignores bots", async () => {
  expect((await submit("{")).status).toBe(400);
  expect((await submit(null)).status).toBe(400);
  expect(
    (await submit(valid, { Origin: "https://other.example" })).status,
  ).toBe(403);
  expect((await submit({ website: "bot" })).status).toBe(204);
  vi.stubEnv("GRADEAR_INBOX_TOKEN", undefined);
  expect((await submit()).status).toBe(503);
  expect(GET().status).toBe(405);
  expect(github).not.toHaveBeenCalled();
});

it("counts bytes even without an accurate length header", async () => {
  const body = JSON.stringify({ ...valid, extra: "é".repeat(2000) });
  expect((await submit(body)).status).toBe(413);
  expect((await submit(body, { "Content-Length": "1" })).status).toBe(413);
  expect(github).not.toHaveBeenCalled();
});

function listing(count: number, truncated = false) {
  const hour = "inbox/questionnaire/2027011014-";
  return Response.json({
    truncated,
    tree: [
      { path: "inbox/questionnaire", type: "tree" },
      { path: hour + "folder", type: "tree" },
      ...Array.from({ length: count }, (_, i) => ({
        path: hour + i + ".json",
        type: "blob",
      })),
      { path: "inbox/questionnaire/2027011013-old.json", type: "blob" },
      ...Array.from({ length: 400 }, (_, i) => ({
        path: "inbox/deletions/2027011014-" + i + ".json",
        type: "blob",
      })),
    ],
  });
}

it("stops at 400 answers in this UTC hour", async () => {
  github.mockResolvedValueOnce(listing(400));
  const response = await submit();
  expect(response.status).toBe(429);
  expect(await response.text()).toContain(
    "Muitas respostas agora. Tente de novo mais tarde.",
  );
  expect(github).toHaveBeenCalledTimes(1);
});

it("refuses when GitHub cuts the listing, since the count is unknown", async () => {
  github.mockResolvedValueOnce(listing(0, true));
  expect((await submit()).status).toBe(429);
  expect(github).toHaveBeenCalledTimes(1);
});

it("stops one connection at thirty without contacting GitHub or showing its address", async () => {
  github.mockImplementation(async (_url, init) =>
    init?.method === "PUT" ? new Response(null, { status: 201 }) : listing(0),
  );
  const sender = { "x-forwarded-for": "198.51.100.7" };
  for (let i = 0; i < 30; i += 1)
    expect((await submit(valid, sender)).status).toBe(201);
  expect(github).toHaveBeenCalledTimes(60);
  const refused = await submit(valid, sender);
  expect(refused.status).toBe(429);
  expect(await refused.text()).toContain(
    "Muitas respostas desta conexão. Tente de novo em até 10 minutos.",
  );
  expect(github).toHaveBeenCalledTimes(60);
  expect(JSON.stringify(github.mock.calls)).not.toContain("198.51.100.7");
  expect(
    (await submit(valid, { "x-forwarded-for": "198.51.100.8" })).status,
  ).toBe(201);
});

it("accepts exactly 4096 bytes below the cap", async () => {
  github
    .mockResolvedValueOnce(listing(399))
    .mockResolvedValueOnce(new Response(null, { status: 201 }));
  expect((await submit(JSON.stringify(valid).padEnd(4096))).status).toBe(201);
});

it("handles listing, write and network failures", async () => {
  const failure = new Response(null, { status: 500 });
  github
    .mockResolvedValueOnce(failure)
    .mockResolvedValueOnce(listing(0))
    .mockResolvedValueOnce(failure)
    .mockRejectedValueOnce(new Error("offline"));
  for (const calls of [1, 3, 4]) {
    expect((await submit()).status).toBe(502);
    expect(github).toHaveBeenCalledTimes(calls);
  }
});

it("cancels a stream when cumulative bytes exceed the limit", async () => {
  const cancel = vi.fn();
  const body = new ReadableStream({
    start(controller) {
      controller.enqueue(new Uint8Array(4096));
      controller.enqueue(new Uint8Array(1));
    },
    cancel,
  });
  const init = { method: "POST", body, duplex: "half" };
  expect((await POST(new Request(origin, init))).status).toBe(413);
  expect(cancel).toHaveBeenCalledOnce();
  expect(github).not.toHaveBeenCalled();
});

it("accepts a professor name of 120 letters", async () => {
  github
    .mockResolvedValueOnce(listing(0))
    .mockResolvedValueOnce(new Response(null, { status: 201 }));
  const response = await submit({ ...valid, professor: "a".repeat(120) });
  expect(response.status).toBe(201);
});

describe("the status and the mention of a result, together", () => {
  const send = (result?: { status: string; mention: string }) => {
    github
      .mockResolvedValueOnce(listing(0))
      .mockResolvedValueOnce(new Response(null, { status: 201 }));
    return submit({ ...valid, result }, { "x-forwarded-for": "203.0.113.9" });
  };
  it.each([
    ["approved", "SS"],
    ["approved", "MS"],
    ["approved", "MM"],
    ["failed", "SS"],
    ["failed", "MS"],
    ["failed", "MM"],
    ["failed", "MI"],
    ["failed", "II"],
    ["failed", "SR"],
  ])("accepts %s with %s", async (status, mention) => {
    expect((await send({ status, mention })).status).toBe(201);
    expect(github).toHaveBeenCalledTimes(2);
  });
  it.each([
    ["approved", "MI"],
    ["approved", "II"],
    ["approved", "SR"],
  ])("rejects %s with %s", async (status, mention) => {
    const response = await send({ status, mention });
    expect(response.status).toBe(400);
    expect(await response.text()).toBe(
      await (await submit({ ...valid, result: null })).text(),
    );
    expect(github).not.toHaveBeenCalled();
  });
  it("accepts an answer without a result", async () => {
    expect((await send()).status).toBe(201);
  });
});

describe("the term of an answer, by the rule of the screen it comes from", () => {
  const status = async (term: string, origin?: "open") => {
    github.mockImplementation(async (_url, init) =>
      init?.method === "PUT" ? new Response(null, { status: 201 }) : listing(0),
    );
    const sender = { "x-forwarded-for": "203.0.113.55" };
    return (await submit({ ...valid, term, origin }, sender)).status;
  };
  it.each(["2027.1", "2027.2", "2024.2"])(
    "refuses %s on the open page: not over yet, or too old",
    async (term) => {
      expect(await status(term, "open")).toBe(400);
      expect(github).not.toHaveBeenCalled();
    },
  );
  it("takes the current term on the open page once its classes are over", async () => {
    vi.setSystemTime(new Date("2027-07-17T02:59:58Z"));
    expect(await status("2027.1", "open")).toBe(400);
    vi.setSystemTime(new Date("2027-07-17T02:59:59Z"));
    expect(await status("2027.1", "open")).toBe(201);
  });
  it("takes from the invitation the two years it asks about, and no other", async () => {
    // A mention may be on the transcript before the last day of classes.
    expect(await status("2027.1")).toBe(201);
    expect(await status("2025.1")).toBe(201);
    expect(await status("2027.2")).toBe(400);
    expect(await status("2024.2")).toBe(400);
  });
});

it("allows only POST", () => {
  expect(GET().headers.get("Allow")).toBe("POST");
});
