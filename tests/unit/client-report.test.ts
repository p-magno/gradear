// @vitest-environment jsdom
import { expect, it, vi } from "vitest";
it("sends no event details and throttles repeated failures", async () => {
  const send = vi.fn().mockRejectedValue(new Error("offline"));
  vi.stubGlobal("fetch", send);
  try {
    await import("../../src/instrumentation-client");
    window.dispatchEvent(new ErrorEvent("error", { message: "private" }));
    window.dispatchEvent(new Event("unhandledrejection"));
    expect(send).toHaveBeenCalledTimes(1);
    expect(send).toHaveBeenCalledWith(
      "/api/client-error",
      expect.objectContaining({
        method: "POST",
        credentials: "omit",
        referrerPolicy: "no-referrer",
      }),
    );
    expect(JSON.stringify(send.mock.calls)).not.toContain("private");
  } finally {
    vi.unstubAllGlobals();
  }
});
