import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  type Draft,
  clearDraft,
  loadDraft,
  saveDraft,
} from "../../../src/questionnaire/draft";
import { pairOf } from "../../../src/questionnaire/eligible";
import { saveAsked } from "../../../src/questionnaire/state";

const KEY = "gradear.questionnaire.draft";
const NOW = new Date("2027-01-04T12:00:00Z");
const DAY = 24 * 60 * 60 * 1000;
const draft: Draft = {
  course: "TST0001",
  professor: "ANA INVENTADA",
  term: "2026.2",
  answers: { teaching: 4, recommend: "yes" },
  comment: "Aulas inventadas.",
};
let store: Map<string, string>;
beforeEach(() => {
  store = new Map();
  vi.stubGlobal("localStorage", {
    getItem: (key: string) => store.get(key) ?? null,
    setItem: store.set.bind(store),
    removeItem: store.delete.bind(store),
  });
});
afterEach(() => {
  vi.unstubAllGlobals();
});
const change = (fields: object) =>
  store.set(KEY, JSON.stringify({ ...JSON.parse(store.get(KEY)!), ...fields }));

describe("the draft of an answer", () => {
  it("comes back as it was left, and leaves when it is erased", () => {
    expect(loadDraft(NOW)).toBeNull();
    expect(saveDraft(draft, NOW)).toBe(true);
    expect(loadDraft(NOW)).toEqual(draft);
    clearDraft();
    expect(loadDraft(NOW)).toBeNull();
    expect(store.size).toBe(0);
  });

  it("lasts seven days, and is then erased from the device", () => {
    saveDraft(draft, NOW);
    expect(loadDraft(new Date(NOW.getTime() + 7 * DAY))).toEqual(draft);
    expect(loadDraft(new Date(NOW.getTime() + 7 * DAY + 1))).toBeNull();
    expect(store.size).toBe(0);
  });

  it("does not outlive a clock that went back", () => {
    saveDraft(draft, NOW);
    expect(loadDraft(new Date(NOW.getTime() - 1))).toBeNull();
  });

  it.each([
    ["an answer that is not an option", { answers: { teaching: 9 } }],
    ["a question nobody asks", { answers: { other: "yes" } }],
    ["answers that are a list", { answers: [] }],
    ["no answers", { answers: null }],
    ["a comment that is too long", { comment: "a".repeat(1001) }],
    ["a comment that is not text", { comment: 1 }],
    ["no professor", { professor: undefined }],
    ["a course that is not text", { course: 1 }],
    ["a term that is not text", { term: null }],
    ["no date", { savedAt: undefined }],
  ])("is thrown away with %s", (_what, fields) => {
    saveDraft(draft, NOW);
    change(fields);
    expect(loadDraft(NOW)).toBeNull();
    expect(store.size).toBe(0);
  });

  it("is thrown away when the class was already rated, maybe in another tab", () => {
    saveDraft(draft, NOW);
    saveAsked({ never: false, snoozed: [], answered: [pairOf(draft)] });
    expect(loadDraft(NOW)).toBeNull();
    expect(store.has(KEY)).toBe(false);
  });

  it.each(["{", "null", "42"])("is thrown away when it reads %s", (text) => {
    store.set(KEY, text);
    expect(loadDraft(NOW)).toBeNull();
  });

  it("does without a blocked storage, and says that nothing was kept", () => {
    const blocked = () => {
      throw new Error("blocked");
    };
    vi.stubGlobal("localStorage", {
      getItem: blocked,
      setItem: blocked,
      removeItem: blocked,
    });
    expect(saveDraft(draft, NOW)).toBe(false);
    expect(loadDraft(NOW)).toBeNull();
    clearDraft();
  });
});
