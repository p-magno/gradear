// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { useTheme } from "../../../../src/app/planner/use-theme";

const root = document.documentElement;
beforeEach(() => {
  vi.useFakeTimers();
  vi.setSystemTime(new Date(2027, 0, 4, 15, 59));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.restoreAllMocks();
  localStorage.clear();
  delete root.dataset.theme;
  delete root.dataset.scene;
});

describe("the theme of the page", () => {
  it("turns dark and back, and keeps the choice", () => {
    const { result } = renderHook(() => useTheme());
    expect(result.current.dark).toBe(false);
    act(() => result.current.toggle());
    expect(result.current.dark).toBe(true);
    expect(root.dataset.scene).toBe("night");
    expect(localStorage.getItem("gradear-theme")).toBe("dark");
    act(() => result.current.toggle());
    expect(result.current.dark).toBe(false);
    expect(localStorage.getItem("gradear-theme")).toBe("light");
  });
  it("still turns dark when the storage is blocked", () => {
    for (const method of ["getItem", "setItem"] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new Error("denied");
      });
    }
    const { result } = renderHook(() => useTheme());
    act(() => result.current.toggle());
    expect(result.current.dark).toBe(true);
    expect(root.dataset.theme).toBe("dark");
  });
  it("changes the scenery as the clock moves, until the screen leaves", () => {
    const { unmount } = renderHook(() => useTheme());
    expect(root.dataset.scene).toBe("day");
    act(() => vi.advanceTimersByTime(60_000));
    expect(root.dataset.scene).toBe("dusk");
    unmount();
    vi.advanceTimersByTime(3 * 3_600_000);
    expect(root.dataset.scene).toBe("dusk");
  });
  it("is light in the page the server draws", () => {
    root.dataset.theme = "dark";
    const Theme = () =>
      createElement("p", null, `dark:${String(useTheme().dark)}`);
    expect(renderToString(createElement(Theme))).toContain("dark:false");
  });
});
