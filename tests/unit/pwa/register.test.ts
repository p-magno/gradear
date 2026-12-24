import { describe, expect, it, vi } from "vitest";
import {
  registerServiceWorker,
  shouldRegister,
} from "../../../src/pwa/register";

interface FakeController {
  id: string;
  state: string;
  postMessage(): void;
  addEventListener(name: string, run: () => void): void;
}

const activated = (id = "sw"): FakeController => ({
  id,
  state: "activated",
  postMessage() {},
  addEventListener() {},
});

function page(
  loaded: boolean,
  controller: FakeController | null = activated(),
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
  it("does nothing when registration is off, so development keeps fresh files", () => {
    const { register, win, nav } = page(true);
    registerServiceWorker(nav, win, false);
    expect(register).not.toHaveBeenCalled();
  });

  it("does nothing where the browser has no service workers", () => {
    const { win } = page(true);
    expect(() => registerServiceWorker({}, win, true)).not.toThrow();
  });

  it("registers /sw.js for the whole site, never from the HTTP cache", () => {
    const { register, win, nav } = page(true);
    registerServiceWorker(nav, win, true);
    expect(register).toHaveBeenCalledWith("/sw.js", {
      scope: "/",
      updateViaCache: "none",
    });
  });

  it("waits for the page to finish loading before it competes for the network", () => {
    const { register, listeners, win, nav } = page(false);
    registerServiceWorker(nav, win, true);
    expect(register).not.toHaveBeenCalled();
    listeners.load();
    expect(register).toHaveBeenCalledTimes(1);
  });

  it("swallows a refused registration; the app works without it", async () => {
    const { register, win, nav } = page(true);
    register.mockRejectedValue(new Error("blocked"));
    registerServiceWorker(nav, win, true);
    await Promise.resolve();
    expect(register).toHaveBeenCalled();
  });

  it("hands the controlling worker to the callback once the page is controlled", async () => {
    const controller = activated();
    const { win, nav } = page(true, controller);
    const onControlled = vi.fn();
    registerServiceWorker(nav, win, true, onControlled);
    await vi.waitFor(() =>
      expect(onControlled).toHaveBeenCalledWith(controller),
    );
  });

  it("waits for the first claim when the page was not controlled yet", async () => {
    const { win, nav, worker } = page(true, null);
    const late = activated("late");
    const onControlled = vi.fn();
    registerServiceWorker(nav, win, true, onControlled);
    await new Promise((resolve) => setTimeout(resolve, 0));
    expect(onControlled).not.toHaveBeenCalled();
    (nav.serviceWorker as { controller: unknown }).controller = late;
    worker.controllerchange();
    await vi.waitFor(() => expect(onControlled).toHaveBeenCalledWith(late));
  });

  it("tells the worker of an update too, so the new build also works offline", async () => {
    const { win, nav, worker } = page(true);
    const onControlled = vi.fn();
    registerServiceWorker(nav, win, true, onControlled);
    await vi.waitFor(() => expect(onControlled).toHaveBeenCalledTimes(1));
    const updated = activated("updated");
    (nav.serviceWorker as { controller: unknown }).controller = updated;
    worker.controllerchange();
    expect(onControlled).toHaveBeenCalledTimes(2);
    expect(onControlled).toHaveBeenLastCalledWith(updated);
  });

  it("waits for the worker of an update to drop the caches of the build before", async () => {
    const { win, nav, worker } = page(true);
    const onControlled = vi.fn();
    registerServiceWorker(nav, win, true, onControlled);
    await vi.waitFor(() => expect(onControlled).toHaveBeenCalledTimes(1));
    let changed = () => {};
    const updated = {
      ...activated("updated"),
      state: "activating",
      addEventListener: (_name: string, run: () => void) => {
        changed = run;
      },
    };
    (nav.serviceWorker as { controller: unknown }).controller = updated;
    worker.controllerchange();
    expect(onControlled).toHaveBeenCalledTimes(1);
    updated.state = "activated";
    changed();
    expect(onControlled).toHaveBeenCalledTimes(2);
    expect(onControlled).toHaveBeenLastCalledWith(updated);
  });

  it("does not tell a worker that was replaced before it was ready", async () => {
    let changed = () => {};
    const replaced = {
      ...activated("replaced"),
      state: "activating",
      addEventListener: (_name: string, run: () => void) => {
        changed = run;
      },
    };
    const { win, nav } = page(true, replaced);
    const onControlled = vi.fn();
    registerServiceWorker(nav, win, true, onControlled);
    await new Promise((resolve) => setTimeout(resolve, 0));
    replaced.state = "redundant";
    changed();
    expect(onControlled).not.toHaveBeenCalled();
  });
});

describe("shouldRegister", () => {
  it.each([
    ["production", undefined, true],
    ["production", "", true],
    ["production", "production", true],
    ["production", "preview", false],
    ["production", "development", false],
    ["development", undefined, false],
    ["development", "production", false],
    ["test", "production", false],
  ])("node %s, vercel %s -> %s", (node, vercel, expected) => {
    expect(shouldRegister(node, vercel)).toBe(expected);
  });
});
