// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  readBlocked,
  useBlocked,
} from "../../../../src/app/planner/use-blocked";
import { EMPTY_WEEK } from "../../../../src/engine/week-mask";

const KEY = "gradear.blocked";
const read = () => renderHook(() => useBlocked()).result;

afterEach(() => {
  vi.restoreAllMocks();
  const hook = read();
  act(() => hook.current[1](EMPTY_WEEK));
  cleanup();
  localStorage.clear();
});

describe("the hours marked “Não posso”", () => {
  it("stay on the device, and not in the address", () => {
    const first = read();
    act(() => first.current[1]([1, 0, 0, 0, 0, 1 << 14]));
    expect(first.current[0]).toEqual([1, 0, 0, 0, 0, 1 << 14]);
    expect(read().current[0]).toEqual([1, 0, 0, 0, 0, 1 << 14]);
    expect(localStorage.getItem(KEY)).toBe("[1,0,0,0,0,16384]");
    expect(window.location.hash).toBe("");
  });
  it("leave nothing behind when the last one goes", () => {
    const hook = read();
    act(() => hook.current[1]([1, 0, 0, 0, 0, 0]));
    act(() => hook.current[1](EMPTY_WEEK));
    expect(hook.current[0]).toEqual(EMPTY_WEEK);
    expect(localStorage.getItem(KEY)).toBeNull();
  });
  it.each([
    null,
    "",
    "not json",
    "null",
    "{}",
    "[1,2,3]",
    "[1,0,0,0,0,0,0]",
    '["1",0,0,0,0,0]',
    "[-1,0,0,0,0,0]",
    "[0.5,0,0,0,0,0]",
    "[32768,0,0,0,0,0]",
    "[null,0,0,0,0,0]",
  ])("are none when what is saved is damaged: %s", (text) => {
    expect(readBlocked(text)).toEqual(EMPTY_WEEK);
  });
  it("last until the page reloads when the storage is blocked", () => {
    const refuse = () => {
      throw new DOMException("blocked", "SecurityError");
    };
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(refuse);
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(refuse);
    vi.spyOn(Storage.prototype, "removeItem").mockImplementation(refuse);
    const hook = read();
    expect(hook.current[0]).toEqual(EMPTY_WEEK);
    act(() => hook.current[1]([2, 0, 0, 0, 0, 0]));
    expect(hook.current[0]).toEqual([2, 0, 0, 0, 0, 0]);
    act(() => hook.current[1](EMPTY_WEEK));
    expect(hook.current[0]).toEqual(EMPTY_WEEK);
  });
  it("follow what another tab marks", () => {
    const hook = read();
    act(() => {
      localStorage.setItem(KEY, "[4,0,0,0,0,0]");
      window.dispatchEvent(new StorageEvent("storage", { key: KEY }));
    });
    expect(hook.current[0]).toEqual([4, 0, 0, 0, 0, 0]);
  });
});
