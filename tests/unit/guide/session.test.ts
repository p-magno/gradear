import { describe, expect, it } from "vitest";
import { FRESH, offerOf, readSession } from "../../../src/app/guide/session";

describe("readSession", () => {
  const saved = (offer: string) =>
    JSON.stringify({ screen: "avoid", want: ["freeSaturday"], offer });
  it("brings the path back when the offer is the same", () => {
    const { session, changed } = readSession(saved("a"), "a");
    expect(session.screen).toBe("avoid");
    expect(changed).toBe(false);
  });
  it("drops what was saved for another offer and says so", () => {
    const { session, changed } = readSession(saved("a"), "b");
    expect(session).toEqual({ ...FRESH, offer: "b" });
    expect(changed).toBe(true);
  });
  it("opens question 3 on the deck, unless the student chose the other view", () => {
    expect(readSession(null, "a").session.mode).toBe("deck");
    const chosen = (mode?: string) =>
      readSession(JSON.stringify({ offer: "a", mode }), "a").session.mode;
    expect(chosen()).toBe("deck");
    expect(chosen("nonsense")).toBe("deck");
    expect(chosen("time")).toBe("time");
  });
  it("starts fresh, without a warning, when nothing was saved", () => {
    expect(readSession(null, "b").changed).toBe(false);
  });
});

describe("a saved path that was edited", () => {
  const read = (saved: object) =>
    readSession(JSON.stringify({ offer: "a", ...saved }), "a").session;

  it.each(["start", "want", "avoid", "third"])("reopens on %s", (screen) => {
    expect(read({ screen }).screen).toBe(screen);
  });
  it("opens on the first screen when the saved one does not exist", () => {
    expect(read({ screen: "nowhere" }).screen).toBe("start");
  });
  it("keeps at most two known answers of each kind", () => {
    const answers = ["nonsense", "freeSaturday", "freeSaturday", "extra"];
    const known = read({ want: answers, avoid: answers });
    expect(known.want).toEqual(["freeSaturday", "freeSaturday"]);
    expect(known.avoid).toEqual(["freeSaturday", "freeSaturday"]);
    const many = Array(3).fill("freeSaturday");
    expect(read({ want: many }).want).toHaveLength(2);
    expect(read({ want: "freeSaturday" }).want).toEqual([]);
  });
  it("keeps the earlier priorities only when they are a set of them", () => {
    expect(read({ base: { freeDays: "S" } }).base).toEqual({ freeDays: "S" });
    for (const base of ["S", 3, null, undefined]) {
      expect(read({ base }).base).toBeNull();
    }
  });
  it("keeps the steps that name a course, with the ids that are text", () => {
    const trail = [
      null,
      { course: 5, ids: ["x"] },
      { course: "TST0001", ids: ["TST0001-01", 4] },
      { course: "TST0002", ids: "TST0002-01" },
    ];
    expect(read({ trail }).trail).toStrictEqual([
      { course: "TST0001", ids: ["TST0001-01"] },
      { course: "TST0002", ids: [] },
    ]);
    expect(read({ trail: "TST0001" }).trail).toStrictEqual([]);
  });
  it("keeps the place in the deck only when it is a whole number from zero", () => {
    expect(read({ deck: { index: 3 } }).deck.index).toBe(3);
    for (const index of [-1, 1.5, "2", null]) {
      expect(read({ deck: { index } }).deck.index).toBe(0);
    }
  });
  it("keeps only the cards kept or passed", () => {
    const history = ["keep", "junk", "pass", 1];
    expect(read({ deck: { history } }).deck.history).toEqual(["keep", "pass"]);
    expect(read({ deck: { history: "keep" } }).deck.history).toEqual([]);
  });
  it.each(["{broken", "5", '"text"', "null", "0"])(
    "starts fresh, without a warning, from %j",
    (raw) => {
      expect(readSession(raw, "a")).toEqual({
        session: { ...FRESH, offer: "a" },
        changed: false,
      });
    },
  );
});

describe("offerOf", () => {
  const term = { term: "2031.1", collectedAt: "2031-01-02" };
  const offered = (code: string, sections: number) => ({
    code,
    sections: Array(sections).fill({}),
  });
  const name = (data = term, courses = [offered("TST0001", 2)]) =>
    offerOf(data, courses);

  it("is the same for the same data", () => {
    expect(name()).toBe(name());
  });
  it("changes with the term, the day of the data, the courses and their sections", () => {
    const names = [
      name(),
      name({ ...term, term: "2031.2" }),
      name({ ...term, collectedAt: "2031-01-03" }),
      name(term, [offered("TST0002", 2)]),
      name(term, [offered("TST0001", 3)]),
      name(term, [offered("TST0001", 2), offered("TST0002", 1)]),
      offerOf(term),
    ];
    expect(new Set(names).size).toBe(names.length);
  });
});
