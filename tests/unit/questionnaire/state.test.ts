import { afterEach, expect, it, vi } from "vitest";
import { loadAsked, saveAsked } from "../../../src/questionnaire/state";

const empty = { never: false, snoozed: [], answered: [] };
afterEach(() => {
  vi.unstubAllGlobals();
});
it.each([
  null,
  "{",
  "null",
  "42",
  JSON.stringify({ ...empty, never: 1 }),
  JSON.stringify({ ...empty, snoozed: [1] }),
  JSON.stringify({ ...empty, answered: "bad" }),
])("falls back on missing or invalid state %s", (value) => {
  vi.stubGlobal("localStorage", { getItem: () => value });
  expect(loadAsked()).toEqual(empty);
});
it("tolerates blocked reads and writes", () => {
  const blocked = () => {
    throw new Error("blocked");
  };
  vi.stubGlobal("localStorage", { getItem: blocked, setItem: blocked });
  saveAsked(empty);
  expect(loadAsked()).toEqual(empty);
});
it("round trips the device preferences", () => {
  const store = new Map<string, string>();
  vi.stubGlobal("localStorage", {
    getItem: store.get.bind(store),
    setItem: store.set.bind(store),
  });
  const asked = { never: true, snoozed: ["A|ANA"], answered: ["B|BIA"] };
  saveAsked(asked);
  expect(store.has("gradear.questionnaire")).toBe(true);
  expect(loadAsked()).toEqual(asked);
});
