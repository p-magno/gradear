import { afterEach, describe, expect, it, vi } from "vitest";
import { GET } from "../../src/app/api/health/route";
import { POST } from "../../src/app/api/client-error/route";
import { onRequestError } from "../../src/instrumentation";
afterEach(() => {
  vi.unstubAllEnvs();
  vi.restoreAllMocks();
});
describe("operations", () => {
  it("defaults off, reads flags at runtime and never caches a probe", async () => {
    vi.stubEnv("GRADEAR_EXPERIMENTAL_CRITERIA", "0");
    const req = new Request("https://example.org/api/health");
    const result = await GET(req);
    expect(result.headers.get("cache-control")).toBe("no-store");
    expect((await result.json()).flags.experimentalCriteria).toBe(false);
    vi.stubEnv("GRADEAR_EXPERIMENTAL_CRITERIA", "1");
    expect((await (await GET(req)).json()).flags.experimentalCriteria).toBe(
      true,
    );
    req.headers.set("x-gradear-probe", "1");
    const probe = await GET(req);
    expect(probe.headers.get("cache-control")).toBe("no-store");
    expect(await probe.json()).toEqual({ status: "ok" });
  });
  it("logs fixed labels only and rejects cross-site and non-empty bodies", async () => {
    const log = vi.spyOn(console, "error").mockImplementation(() => {});
    const send = (site: string, body?: string) =>
      POST(
        new Request("https://example.org/api/client-error?secret=private", {
          method: "POST",
          headers: { "x-gradear-event": "error", "sec-fetch-site": site },
          body,
        }),
      );
    expect((await send("cross-site")).status).toBe(400);
    expect((await send("same-origin", "private")).status).toBe(400);
    expect((await send("same-origin", "")).status).toBe(204);
    log.mockClear();
    const bare = new Request("https://example.org/api/client-error", {
      method: "POST",
      headers: { "sec-fetch-site": "same-origin" },
    });
    expect((await POST(bare)).status).toBe(400);
    expect(log).not.toHaveBeenCalled();
    bare.headers.set("x-gradear-event", "error");
    expect((await POST(bare)).status).toBe(204);
    log.mockClear();
    expect((await send("same-origin", "")).status).toBe(204);
    onRequestError();
    expect(log.mock.calls.map(([line]) => JSON.parse(line))).toEqual(
      ["client", "server"].map((source) => ({
        level: "error",
        event: "app_failure",
        source,
      })),
    );
  });
});
