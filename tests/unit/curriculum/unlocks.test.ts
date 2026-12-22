import { describe, expect, it } from "vitest";
import type { Catalog, CatalogCourse } from "../../../src/adapters/unb/catalog";
import type {
  Curriculum,
  CurriculumCourse,
} from "../../../src/curriculum/read";
import { lockedIn, opensOf } from "../../../src/curriculum/unlocks";

type Ways = readonly (readonly string[])[];
const course = (
  code: string,
  prerequisites: Ways = [],
  extra: Partial<CurriculumCourse> = {},
): CurriculumCourse => ({
  code,
  name: `Nome ${code}`,
  hours: 60,
  suggestedTerm: 1,
  mandatory: true,
  unit: null,
  prerequisites,
  equivalents: [],
  ...extra,
});
const matrix = (...courses: CurriculumCourse[]): Curriculum => ({
  degree: "Engenharia",
  code: "1/1",
  confidence: "official",
  inForceFrom: null,
  optionalHours: null,
  minHoursPerTerm: null,
  maxHoursPerTerm: null,
  courses,
});
const catalogOf = (
  entries: Record<string, Partial<CatalogCourse>> = {},
): Catalog => ({
  source: null,
  courses: new Map(
    Object.entries(entries).map(([code, entry]) => [
      code,
      {
        code,
        name: `Nome ${code}`,
        unit: null,
        equivalents: null,
        prerequisites: null,
        ...entry,
      },
    ]),
  ),
});
const locked = (
  curriculum: Curriculum,
  done: readonly string[] = [],
  catalog = catalogOf(),
  direct = done,
  taking: readonly string[] = [],
) => lockedIn(curriculum, catalog, new Set(done), new Set(direct), taking);

describe("lockedIn", () => {
  it("gives the pending mandatory courses that still miss something, and the codes missing", () => {
    const all = matrix(
      course("A"),
      course("B", [["A"]]),
      course("C", [["A", "B"], ["Z"]]),
      course("OPT", [["B"]], { mandatory: false }),
    );
    expect(locked(all)).toEqual([
      { code: "B", ways: [["A"]] },
      { code: "C", ways: [["A", "B"], ["Z"]] },
    ]);
    expect(locked(all, ["A"])).toEqual([{ code: "C", ways: [["B"], ["Z"]] }]);
    expect(locked(all, ["A", "B"])).toEqual([]);
  });

  it("is not locked when one alternative is met, whatever the others ask", () => {
    const all = matrix(course("C", [["A", "B"], ["Z"]]));
    expect(locked(all, ["Z"])).toEqual([]);
  });

  it("follows the semesters, not the order of the file", () => {
    const all = matrix(
      course("LATE", [["A"]], { suggestedTerm: 5 }),
      course("SOON", [["A"]], { suggestedTerm: 2 }),
    );
    expect(locked(all).map(({ code }) => code)).toEqual(["SOON", "LATE"]);
  });

  it("asks the catalogue when the curriculum has none, and never takes unknown for none", () => {
    const all = matrix(course("X"), course("Y"), course("W"), course("Q"));
    const catalog = catalogOf({
      X: { prerequisites: [["A"]] },
      Y: { prerequisites: null },
      Q: { prerequisites: [] },
    });
    // Y and W are unknown: nobody says that they are locked, nor what opens them.
    expect(locked(all, [], catalog)).toEqual([{ code: "X", ways: [["A"]] }]);
  });

  it("prefers the curriculum to the catalogue", () => {
    const all = matrix(course("X", [["A"]]));
    const catalog = catalogOf({ X: { prerequisites: [["B"]] } });
    expect(locked(all, [], catalog)[0].ways).toEqual([["A"]]);
  });

  it("accepts what was passed under another code", () => {
    const catalog = catalogOf({
      OLD: { name: "Requisitos" },
      NEW: { name: "Requisitos" },
    });
    expect(locked(matrix(course("X", [["OLD"]])), ["NEW"], catalog)).toEqual(
      [],
    );
    // The equivalent may be known by the curriculum only.
    const own = matrix(
      course("A", [], { equivalents: [["EQ"]] }),
      course("X", [["A"]]),
    );
    expect(locked(own, ["EQ"])).toEqual([]);
    expect(locked(own, ["EQ"], catalogOf(), [])).toHaveLength(1);
  });

  it("names the course of the curriculum that stands for an old code", () => {
    const all = matrix(
      course("NEW", [], { name: "Requisitos" }),
      course("ED1", [], { equivalents: [["ED0"]] }),
      course("X", [["OLD"]]),
      course("Y", [["ED0"]]),
    );
    const catalog = catalogOf({ OLD: { name: "Requisitos" } });
    expect(locked(all, [], catalog)).toEqual([
      { code: "X", ways: [["NEW"]] },
      { code: "Y", ways: [["ED1"]] },
    ]);
  });

  it("takes an equivalent the student chose, once when it stands for two", () => {
    const all = matrix(
      course("T1", [], { equivalents: [["BOTH"]] }),
      course("T2", [], { equivalents: [["BOTH"], ["P", "Q"]] }),
      course("X", [["T1", "T2"]]),
    );
    const ways = (...taking: string[]) =>
      locked(all, [], catalogOf(), [], taking)[0].ways.map((way) =>
        [...way].sort().join("+"),
      );
    expect(ways()).toEqual(["T1+T2"]);
    expect(ways("BOTH")).toEqual(["T1+T2", "BOTH"]);
    // Half of an equivalent does not stand for it.
    expect(ways("P")).toEqual(["T1+T2"]);
    expect(ways("P", "Q")).toEqual(["T1+T2", "P+Q+T1"]);
  });

  it("asks only for the rest of an equivalent already begun", () => {
    const all = matrix(
      course("T", [], { equivalents: [["P", "Q"]] }),
      course("X", [["T"]]),
    );
    const ways = (direct: string[]) =>
      locked(all, ["P"], catalogOf(), direct, ["Q"])[0].ways;
    expect(ways(["P"])).toEqual([["T"], ["Q"]]);
    // Counted as passed without being taken, it gives nothing.
    expect(ways([])).toEqual([["T"]]);
  });

  it("does not name a course already counted as passed as the one to take", () => {
    const all = matrix(
      course("DONE", [], { equivalents: [["T"]] }),
      course("X", [["T"]]),
    );
    expect(locked(all, ["DONE"], catalogOf(), [])[0].ways).toEqual([["T"]]);
  });

  it("reads the same name with or without the accents", () => {
    const all = matrix(
      course("NEW", [], { name: "Circuitos Eletricos 1" }),
      course("X", [["OLD"]]),
    );
    const catalog = catalogOf({ OLD: { name: "Circuitos Elétricos 1" } });
    expect(locked(all, [], catalog)[0].ways).toEqual([["NEW"]]);
    expect(locked(all, ["NEW"], catalog)).toEqual([]);
  });

  it("does not combine a long list with every equivalent of it", () => {
    const long = (n: number) => {
      const codes = Array.from({ length: n }, (_, i) => `T${i}`);
      const twins = codes.map((code) =>
        course(`${code}B`, [], { equivalents: [[code]] }),
      );
      return locked(
        matrix(
          ...twins,
          ...codes.map((code) => course(code)),
          course("X", [codes]),
        ),
      )[0].ways;
    };
    expect(long(6)).toHaveLength(64);
    expect(long(7)).toEqual([["T0", "T1", "T2", "T3", "T4", "T5", "T6"]]);
    expect(long(30)).toHaveLength(1);
  });

  it("leaves out a way that asks for more than another", () => {
    const all = matrix(course("X", [["A", "B"], ["B"], ["B", "C"], ["D"]]));
    expect(locked(all)[0].ways).toEqual([["B"], ["D"]]);
  });

  it("never opens a course with itself", () => {
    expect(locked(matrix(course("X", [["X"], ["A"]])))[0].ways).toEqual([
      ["A"],
    ]);
    expect(locked(matrix(course("X", [["X"]])))).toEqual([
      { code: "X", ways: [] },
    ]);
  });
});

describe("opensOf", () => {
  it("tells what opens now from what comes later", () => {
    const chain = locked(
      matrix(
        course("A"),
        course("B", [["A"]]),
        course("C", [["B"]]),
        course("D", [["C"]]),
        course("E", [["Z"]]),
      ),
    );
    expect(opensOf("A", chain)).toEqual({ now: ["B"], later: ["C", "D"] });
    expect(opensOf("D", chain)).toEqual({ now: [], later: [] });
  });

  it("leaves for later what also asks for another course", () => {
    const chain = locked(matrix(course("X", [["A", "B"]])));
    expect(opensOf("A", chain)).toEqual({ now: [], later: ["X"] });
    // With the other one passed, it opens now.
    const rest = locked(matrix(course("X", [["A", "B"]])), ["B"]);
    expect(opensOf("A", rest)).toEqual({ now: ["X"], later: [] });
  });

  it("counts a course for each alternative that asks for it", () => {
    const chain = locked(matrix(course("X", [["A"], ["B", "C"]])));
    expect(opensOf("A", chain).now).toEqual(["X"]);
    expect(opensOf("B", chain)).toEqual({ now: [], later: ["X"] });
  });

  it("ends in a cycle, and a course does not open itself", () => {
    const chain = locked(
      matrix(course("A", [["C"]]), course("B", [["A"]]), course("C", [["B"]])),
    );
    expect(opensOf("A", chain)).toEqual({ now: ["B"], later: ["C"] });
  });

  it("keeps the order of the semesters", () => {
    const chain = locked(
      matrix(
        course("LAST", [["A"]], { suggestedTerm: 9 }),
        course("NEXT", [["A"]], { suggestedTerm: 2 }),
      ),
    );
    expect(opensOf("A", chain).now).toEqual(["NEXT", "LAST"]);
  });
});
