import { describe, expect, it, vi } from "vitest";
import { registerServiceWorker } from "../../../src/pwa/register";

function page(
  loaded: boolean,
  controller: { postMessage(): void } | null = { postMessage() {} },
) {
  const register = vi.fn().mockResolvedValue({});
  const listeners: Record<string, () => void> = {};
  const worker: Record<string, () => void> = {};
  const win = {
    document: { readyState: loaded ? "complete" : "loading" },
    addEventListener: (name: string, run: () => void) => {
      listeners[name] = run;
    },
  };
  return {
    register,
    listeners,
    win,
    worker,
    nav: {
      serviceWorker: {
        register,
        controller,
        addEventListener: (name: string, run: () => void) => {
          worker[name] = run;
        },
      },
    },
  };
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

  it("hands the controlling worker to the callback once the page is controlled", async () => {
    const controller = { id: "sw", postMessage() {} };
    const { win, nav } = page(true, controller);
    const onControlled = vi.fn();
    registerServiceWorker(nav, win, "production", onControlled);
    await vi.waitFor(() =>
      expect(onControlled).toHaveBeenCalledWith(controller),
    );
  });

  it("waits for the first claim when the page was not controlled yet", async () => {
    const { win, nav, worker } = page(true, null);
    const late = { id: "late", postMessage() {} };
    const onControlled = vi.fn();
    registerServiceWorker(nav, win, "production", onControlled);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(onControlled).not.toHaveBeenCalled();
    (nav.serviceWorker as { controller: unknown }).controller = late;
    worker.controllerchange();
    await vi.waitFor(() => expect(onControlled).toHaveBeenCalledWith(late));
  });
});
