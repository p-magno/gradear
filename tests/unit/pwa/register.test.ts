import { describe, expect, it, vi } from "vitest";
import { registerServiceWorker } from "../../../src/pwa/register";

function page(loaded: boolean) {
  const register = vi.fn().mockResolvedValue({});
  const listeners: Record<string, () => void> = {};
  const win = {
    document: { readyState: loaded ? "complete" : "loading" },
    addEventListener: (name: string, run: () => void) => {
      listeners[name] = run;
    },
  };
  return { register, listeners, win, nav: { serviceWorker: { register } } };
}

describe("registerServiceWorker", () => {
  it("does nothing outside production, so development keeps fresh files", () => {
    const { register, win, nav } = page(true);
    registerServiceWorker(nav, win, "development");
    expect(register).not.toHaveBeenCalled();
  });

  it("does nothing where the browser has no service workers", () => {
    const { win } = page(true);
    expect(() => registerServiceWorker({}, win, "production")).not.toThrow();
  });

  it("registers /sw.js for the whole site, never from the HTTP cache", () => {
    const { register, win, nav } = page(true);
    registerServiceWorker(nav, win, "production");
    expect(register).toHaveBeenCalledWith("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    });
  });

  it("waits for the page to finish loading before it competes for the network", () => {
    const { register, listeners, win, nav } = page(false);
    registerServiceWorker(nav, win, "production");
    expect(register).not.toHaveBeenCalled();
    listeners.load();
    expect(register).toHaveBeenCalledTimes(1);
  });

  it("swallows a refused registration; the app works without it", async () => {
    const { register, win, nav } = page(true);
    register.mockRejectedValue(new Error("blocked"));
    registerServiceWorker(nav, win, "production");
    await Promise.resolve();
    expect(register).toHaveBeenCalled();
  });
});
