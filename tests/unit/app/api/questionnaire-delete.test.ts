import { createHash } from "node:crypto";
import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { GET, POST } from "../../../../src/app/api/questionnaire/delete/route";

const base =
  "https://api.github.com/repos/p-magno/gradear-dados/contents/inbox/deletions";
const tree =
  "https://api.github.com/repos/p-magno/gradear-dados/git/trees/inbox?recursive=1";
const origin = "https://example.org";
const code = "AbCdEf1234567890";
const github = vi.fn<typeof fetch>();
const methods = [
  "log",
  "info",
  "warn",
  "error",
  "debug",
  "trace",
  "dir",
  "table",
] as const;

// The count of a connection outlives a test, so each test is another connection.
let connection = 0;

function submit(body: unknown = { code }, source = origin) {
  return POST(
    new Request(origin + "/api/questionnaire/delete", {
      method: "POST",
      headers: { Origin: source, "x-forwarded-for": "192.0.2." + connection },
      body: JSON.stringify(body),
    }),
  );
}

beforeEach(() => {
  connection += 1;
  vi.useFakeTimers({ toFake: ["Date"] });
  vi.setSystemTime(new Date("2027-01-10T14:58:32Z"));
  vi.stubEnv("GRADEAR_INBOX_TOKEN", "test-only");
  vi.stubGlobal("fetch", github.mockReset());
  for (const method of methods)
    vi.spyOn(console, method).mockImplementation(() => {});
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  try {
    for (const method of methods)
      expect(console[method]).not.toHaveBeenCalled();
  } finally {
    vi.restoreAllMocks();
  }
});

it.each([code, "_-".repeat(16)])(
  "queues only the hash for code %#",
  async (value) => {
    github
      .mockResolvedValueOnce(new Response(null, { status: 404 }))
      .mockResolvedValueOnce(new Response(null, { status: 201 }));
    const response = await submit({
      code: value,
      extra: "private",
      website: "",
    });
    expect(response.status).toBe(202);
    expect(await response.text()).not.toContain(value);
    expect(github).toHaveBeenCalledTimes(2);
    const [[url, get], [path, put]] = github.mock.calls;
    expect(url).toBe(tree);
    expect(get?.method).toBe("GET");
    expect(String(path).startsWith(base + "/")).toBe(true);
    expect(String(path).slice(base.length + 1)).toMatch(
      /^2027011014-[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}\.json$/,
    );
    expect(put?.method).toBe("PUT");
    const payload = JSON.parse(String(put?.body));
    expect(payload).toEqual({
      branch: "inbox",
      message: "chore(inbox): questionnaire deletion",
      content: expect.any(String),
    });
    const raw = Buffer.from(payload.content, "base64").toString();
    expect(raw).not.toContain(value);
    expect(JSON.parse(raw)).toStrictEqual({
      schemaVersion: 1,
      deleteHash: createHash("sha256").update(value).digest("hex"),
    });
  },
);

it.each([
  {},
  { code: code.slice(1) },
  { code: "a".repeat(33) },
  { code: code + "!" },
  { code: 123 },
  { code: [code] },
])("rejects invalid code %#", async (body) => {
  expect((await submit(body)).status).toBe(400);
  expect(github).not.toHaveBeenCalled();
});

it("checks bots, size, origin and configuration before contacting GitHub", async () => {
  expect((await submit({ website: "bot" })).status).toBe(204);
  expect((await submit({ code, extra: "é".repeat(2048) })).status).toBe(413);
  expect((await submit({ code }, "https://other.example")).status).toBe(403);
  vi.stubEnv("GRADEAR_INBOX_TOKEN", undefined);
  expect((await submit()).status).toBe(503);
  expect(github).not.toHaveBeenCalled();
});

it("stops at 60 deletions this UTC hour", async () => {
  github.mockResolvedValueOnce(
    Response.json({
      truncated: false,
      tree: Array.from({ length: 60 }, (_, i) => ({
        path: "inbox/deletions/2027011014-" + i + ".json",
        type: "blob",
      })),
    }),
  );
  const response = await submit();
  expect(response.status).toBe(429);
  expect(await response.json()).toEqual({
    error: "Muitos pedidos agora. Tente de novo mais tarde.",
  });
  expect(github).toHaveBeenCalledExactlyOnceWith(
    tree,
    expect.objectContaining({ method: "GET" }),
  );
});

it("accepts deletions whatever the number of answers this hour", async () => {
  github.mockImplementation(async (_url, init) =>
    init?.method === "PUT"
      ? new Response(null, { status: 201 })
      : Response.json({
          truncated: false,
          tree: Array.from({ length: 400 }, (_, i) => ({
            path: "inbox/questionnaire/2027011014-" + i + ".json",
            type: "blob",
          })),
        }),
  );
  for (let i = 0; i < 12; i += 1) expect((await submit()).status).toBe(202);
});

it.each([
  [59, 202],
  [60, 429],
])(
  "counts %i deletions even when the answers cut the listing",
  async (count, status) => {
    github
      .mockResolvedValueOnce(
        Response.json({
          truncated: true,
          tree: Array.from({ length: count }, (_, i) => ({
            path: "inbox/deletions/2027011014-" + i + ".json",
            type: "blob",
          })),
        }),
      )
      .mockResolvedValueOnce(new Response(null, { status: 201 }));
    expect((await submit()).status).toBe(status);
  },
);

it("handles GitHub failures", async () => {
  github
    .mockResolvedValueOnce(new Response(null, { status: 500 }))
    .mockResolvedValueOnce(Response.json({ truncated: false, tree: [] }))
    .mockResolvedValueOnce(new Response(null, { status: 500 }))
    .mockRejectedValueOnce(new Error("offline"));
  for (const calls of [1, 3, 4]) {
    expect((await submit()).status).toBe(502);
    expect(github).toHaveBeenCalledTimes(calls);
  }
});

it("allows only POST", () => {
  const response = GET();
  expect(response.status).toBe(405);
  expect(response.headers.get("Allow")).toBe("POST");
});

it("asks GitHub the same for a code pasted with spaces as for a clean one", async () => {
  github.mockImplementation(async (_url, init) =>
    init?.method === "PUT"
      ? new Response(null, { status: 201 })
      : Response.json({ truncated: false, tree: [] }),
  );
  expect((await submit({ code })).status).toBe(202);
  expect((await submit({ code: `  ${code}\n` })).status).toBe(202);
  const [clean, pasted] = github.mock.calls
    .filter(([, init]) => init?.method === "PUT")
    .map(([, init]) => String(init?.body));
  expect(pasted).toBe(clean);
});

it("stops one connection at twenty without contacting GitHub or showing its address", async () => {
  github.mockImplementation(async (_url, init) =>
    init?.method === "PUT"
      ? new Response(null, { status: 201 })
      : Response.json({ truncated: false, tree: [] }),
  );
  for (let i = 0; i < 20; i += 1) expect((await submit()).status).toBe(202);
  expect(github).toHaveBeenCalledTimes(40);
  const refused = await submit();
  expect(refused.status).toBe(429);
  expect(await refused.json()).toEqual({
    error: "Muitos pedidos desta conexão. Tente de novo em até 1 hora.",
  });
  expect(github).toHaveBeenCalledTimes(40);
  expect(JSON.stringify(github.mock.calls)).not.toContain(
    "192.0.2." + connection,
  );
  connection += 1;
  expect((await submit()).status).toBe(202);
});

it("does not spend the limit on a code in the wrong format", async () => {
  github.mockImplementation(async (_url, init) =>
    init?.method === "PUT"
      ? new Response(null, { status: 201 })
      : Response.json({ truncated: false, tree: [] }),
  );
  for (let i = 0; i < 25; i += 1)
    expect((await submit({ code: code + "!" })).status).toBe(400);
  expect(github).not.toHaveBeenCalled();
  for (let i = 0; i < 20; i += 1) expect((await submit()).status).toBe(202);
  expect((await submit()).status).toBe(429);
});
