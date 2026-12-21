// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { SCENE_SCRIPT, startScene } from "../../../src/app/theme";

function at(hour: number) {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2027, 0, 4, hour, 0));
}
function device(dark: boolean) {
  vi.stubGlobal("matchMedia", () => ({ matches: dark }));
}

const root = document.documentElement;
beforeEach(() => {
  localStorage.clear();
  delete root.dataset.theme;
  delete root.dataset.scene;
  device(false);
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("startScene", () => {
  it.each([
    [9, "day"],
    [15, "day"],
    [16, "dusk"],
    [18, "dusk"],
    [19, "day"],
  ])("at %ih the light theme shows the %s scenery", (hour, scene) => {
    at(hour);
    startScene();
    expect(root.dataset.scene).toBe(scene);
    expect(root.dataset.theme).toBeUndefined();
  });

  it("opens light on a dark device until the student picks the dark theme", () => {
    at(12);
    device(true);
    startScene();
    expect(root.dataset.scene).toBe("day");
    localStorage.setItem("gradear-theme", "dark");
    startScene();
    expect(root.dataset.scene).toBe("night");
  });

  it("is night in the dark theme, whatever the hour", () => {
    at(9);
    localStorage.setItem("gradear-theme", "dark");
    startScene();
    expect(root.dataset.scene).toBe("night");
  });

  it("obeys the theme the student chose over the device", () => {
    at(12);
    device(true);
    localStorage.setItem("gradear-theme", "light");
    startScene();
    expect(root.dataset.theme).toBe("light");
    expect(root.dataset.scene).toBe("day");
    localStorage.setItem("gradear-theme", "dark");
    startScene();
    expect(root.dataset.scene).toBe("night");
  });

  it("keeps the theme picked on the page when the storage is blocked", () => {
    at(12);
    vi.stubGlobal("localStorage", {
      getItem: () => {
        throw new Error("blocked");
      },
    });
    root.dataset.theme = "dark";
    startScene();
    expect(root.dataset.theme).toBe("dark");
    expect(root.dataset.scene).toBe("night");
  });

  it("ignores a value nobody wrote", () => {
    at(12);
    localStorage.setItem("gradear-theme", "purple");
    startScene();
    expect(root.dataset.theme).toBeUndefined();
  });

  it("still works when the browser forbids the storage", () => {
    at(17);
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("denied");
    });
    startScene();
    expect(root.dataset.scene).toBe("dusk");
    vi.restoreAllMocks();
  });

  it("runs by itself in the page before the first paint", () => {
    at(17);
    new Function(SCENE_SCRIPT)();
    expect(root.dataset.scene).toBe("dusk");
  });
});
