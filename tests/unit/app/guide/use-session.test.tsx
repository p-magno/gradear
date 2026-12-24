// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  FRESH,
  openOnDeck,
  useSession,
} from "../../../../src/app/guide/session";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  sessionStorage.clear();
});

const open = (offer = "a") =>
  renderHook(({ offer }) => useSession(offer), { initialProps: { offer } });

describe("the path kept in this tab", () => {
  it("comes back after a reload", () => {
    const first = open();
    act(() => first.result.current[1]({ screen: "want" }));
    first.unmount();
    expect(open().result.current[0].screen).toBe("want");
  });
  it("starts over, and says so, when the data change under it", () => {
    const { result, rerender } = open();
    act(() => result.current[1]({ screen: "want" }));
    rerender({ offer: "b" });
    expect(result.current[0]).toEqual({ ...FRESH, offer: "b" });
    expect(result.current[2]).toBe(true);
    act(() => result.current[1]({ screen: "avoid" }));
    expect(result.current[2]).toBe(false);
    expect(result.current[0]).toMatchObject({ offer: "b", screen: "avoid" });
  });
  it("jumps to the deck when asked, on the data now on screen", () => {
    const { result, rerender } = open();
    rerender({ offer: "b" });
    act(() => openOnDeck("b"));
    expect(result.current[0]).toMatchObject({ screen: "third", mode: "deck" });
  });
  it("still works when the tab may not store anything", () => {
    for (const method of ["getItem", "setItem"] as const) {
      vi.spyOn(Storage.prototype, method).mockImplementation(() => {
        throw new Error("denied");
      });
    }
    const { result } = open();
    expect(result.current[0]).toEqual({ ...FRESH, offer: "a" });
    act(() => result.current[1]({ screen: "want" }));
    expect(result.current[0].screen).toBe("want");
    expect(() => openOnDeck("a")).not.toThrow();
  });
});
