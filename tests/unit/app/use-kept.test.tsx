// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

/** A page of its own for each test: the module remembers what the browser refused to save. */
let useKept: typeof import("../../../src/app/kept/use-kept").useKept;
beforeEach(async () => {
  vi.resetModules();
  ({ useKept } = await import("../../../src/app/kept/use-kept"));
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

const open = (term = "2031.1") =>
  renderHook(({ term }) => useKept(term), { initialProps: { term } });
const saved = (weeks: string[], term = "2031.1") =>
  localStorage.setItem("gradear.kept", JSON.stringify({ term, weeks }));

describe("the weeks kept in the deck", () => {
  it("are the same on every part of the page that shows them", () => {
    const one = open();
    const other = open();
    act(() => one.result.current.keep("a"));
    act(() => one.result.current.keep("b"));
    expect(other.result.current.keys).toEqual(["a", "b"]);
    act(() => other.result.current.drop("a"));
    expect(one.result.current.keys).toEqual(["b"]);
  });
  it("follow what another tab saved", () => {
    const { result } = open();
    act(() => {
      saved(["z"]);
      window.dispatchEvent(new StorageEvent("storage"));
    });
    expect(result.current.keys).toEqual(["z"]);
  });
  it("belong to their term, also after the term on screen changes", () => {
    saved(["a"]);
    const { result, rerender } = open();
    expect(result.current.keys).toEqual(["a"]);
    rerender({ term: "2031.2" });
    expect(result.current.keys).toEqual([]);
    act(() => result.current.keep("b"));
    expect(result.current.keys).toEqual(["b"]);
    saved(["b", "c"], "2031.2");
    act(() => result.current.drop("b"));
    expect(result.current.keys).toEqual(["c"]);
  });
  it("are left as saved when a week already there is kept again", () => {
    saved(["a"]);
    const before = localStorage.getItem("gradear.kept");
    const { result } = open();
    act(() => result.current.keep("a"));
    expect(localStorage.getItem("gradear.kept")).toBe(before);
  });
  it("are none in the page the server draws", () => {
    saved(["a"]);
    const Count = () =>
      createElement("p", null, `kept:${useKept("2031.1").keys.length}`);
    expect(renderToString(createElement(Count))).toContain("kept:0");
  });
  it("last until the page reloads when the browser refuses to save", () => {
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    const { result } = open();
    act(() => result.current.keep("a"));
    expect(result.current.keys).toEqual(["a"]);
  });
});
