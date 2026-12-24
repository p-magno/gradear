import { describe, expect, it } from "vitest";
import {
  byLevel,
  fulfilledIn,
  fulfilmentsIn,
  hoursOf,
  isDone,
  offerOf,
  pendingByLevel,
} from "../../../src/curriculum/progress";
import {
  type Curriculum,
  type CurriculumCourse,
} from "../../../src/curriculum/read";

const course = (
  code: string,
  extra: Partial<CurriculumCourse> = {},
): CurriculumCourse => ({
  code,
  name: code,
  hours: 60,
  suggestedTerm: 1,
  mandatory: true,
  unit: null,
  prerequisites: [],
  equivalents: [],
  ...extra,
});
const curriculum = (
  courses: CurriculumCourse[],
  optionalHours: number | null = null,
): Curriculum => ({
  degree: "Engenharia",
  code: "1/1",
  confidence: "official",
  inForceFrom: null,
  optionalHours,
  minHoursPerTerm: null,
  maxHoursPerTerm: null,
  courses,
});

describe("isDone", () => {
  const cálculo = course("MAT0026", { equivalents: [["A1", "A2"], ["B1"]] });
  it("counts the course itself", () => {
    expect(isDone(cálculo, new Set(["MAT0026"]))).toBe(true);
  });
  it("counts an equivalent only when every code of its list was passed", () => {
    expect(isDone(cálculo, new Set(["A1"]))).toBe(false);
    expect(isDone(cálculo, new Set(["A1", "A2"]))).toBe(true);
    expect(isDone(cálculo, new Set(["B1"]))).toBe(true);
  });
  it("is not done with nothing passed", () => {
    expect(isDone(cálculo, new Set())).toBe(false);
  });
});

describe("byLevel and pendingByLevel", () => {
  const all = curriculum([
    course("C3", { suggestedTerm: 3 }),
    course("C1", { suggestedTerm: 1 }),
    course("FREE", { suggestedTerm: null }),
    course("C1B", { suggestedTerm: 1 }),
    course("OPT", { suggestedTerm: null, mandatory: false }),
    course("C2", { suggestedTerm: 2, equivalents: [["EQ"]] }),
  ]);

  it("orders the levels and leaves the ones with no level for last", () => {
    expect(byLevel(all.courses).map(({ level }) => level)).toEqual([
      1,
      2,
      3,
      null,
    ]);
  });

  it("lists the mandatory courses that are not done, by level", () => {
    const left = pendingByLevel(all, new Set(["C1B", "EQ"]));
    expect(
      left.map(({ level, courses }) => [level, courses.map((c) => c.code)]),
    ).toEqual([
      [1, ["C1"]],
      [3, ["C3"]],
      [null, ["FREE"]],
    ]);
  });

  it("is empty when everything mandatory is done", () => {
    expect(
      pendingByLevel(all, new Set(["C1", "C1B", "C2", "C3", "FREE"])),
    ).toEqual([]);
  });
});

describe("offerOf", () => {
  const offered = new Map([
    ["A", { code: "A", sections: [{ campus: "gama" }] }],
    ["B", { code: "B", sections: [{ campus: "darcy-ribeiro" }] }],
    ["U", { code: "U", sections: [{ campus: "unknown" }] }],
    ["E", { code: "E", sections: [] }],
  ]);
  it.each([
    ["A", "open"],
    ["B", "other-campus"],
    ["U", "open"],
    ["E", "none"],
    ["Z", "none"],
  ])("%s is %s with Gama accepted", (code, offer) => {
    expect(offerOf(code, offered, ["gama"])).toBe(offer);
  });
  it("opens with the other campus accepted", () => {
    expect(offerOf("B", offered, ["gama", "darcy-ribeiro"])).toBe("open");
  });
});

describe("hoursOf", () => {
  const all = curriculum(
    [
      course("A", { hours: 90 }),
      course("B", { hours: 60 }),
      course("O1", { hours: 60, mandatory: false }),
      course("O2", { hours: 30, mandatory: false }),
    ],
    120,
  );
  it("counts what is left of the mandatory and what the optional ones already gave", () => {
    expect(hoursOf(all, new Set(["A", "O1"]))).toEqual({
      mandatoryLeft: 60,
      optionalDone: 60,
      optionalLeft: 60,
    });
  });
  it("never goes below zero", () => {
    expect(hoursOf(all, new Set(["O1", "O2", "X"])).optionalLeft).toBe(30);
    expect(
      hoursOf(
        curriculum([course("O", { hours: 200, mandatory: false })], 120),
        new Set(["O"]),
      ).optionalLeft,
    ).toBe(0);
  });
  it("does not invent the optional hours the data does not tell", () => {
    expect(
      hoursOf(curriculum([course("A")]), new Set()).optionalLeft,
    ).toBeNull();
  });
});

describe("offerOf when the unit of the course is not in the offering", () => {
  const none = new Map();
  it("says no section only when the unit is loaded", () => {
    expect(offerOf("X", none, ["gama"], "loaded")).toBe("none");
    expect(offerOf("X", none, ["gama"])).toBe("none");
  });
  it("says not loaded, or not known, instead of no section", () => {
    expect(offerOf("X", none, ["gama"], "not-loaded")).toBe("not-loaded");
    expect(offerOf("X", none, ["gama"], "unknown")).toBe("unknown");
  });
  it("trusts a section that exists, whatever the unit says", () => {
    const has = new Map([["X", { code: "X", sections: [{ campus: "gama" }] }]]);
    expect(offerOf("X", has, ["gama"], "not-loaded")).toBe("open");
  });
});

describe("hoursOf counts a passed course once", () => {
  it("lets one course fulfil only one of the matrix, the mandatory one first", () => {
    const both = curriculum([
      course("A", { hours: 60, equivalents: [["P"]] }),
      course("B", { hours: 90, equivalents: [["P"]] }),
      course("O", { hours: 30, mandatory: false, equivalents: [["P"]] }),
    ]);
    expect(hoursOf(both, new Set(["P"]))).toEqual({
      mandatoryLeft: 90,
      optionalDone: 0,
      optionalLeft: null,
    });
  });

  it("gives the course that is in the matrix its own hours, and leaves the mandatory one pending", () => {
    const own = curriculum([
      course("A", { hours: 90, equivalents: [["X"]] }),
      course("X", { hours: 60, mandatory: false }),
    ]);
    expect(hoursOf(own, new Set(["X"]))).toMatchObject({
      mandatoryLeft: 90,
      optionalDone: 60,
    });
  });

  it("counts an equivalent of several codes once, and only when all were passed", () => {
    const pair = curriculum([
      course("A", { hours: 60, equivalents: [["P", "Q"]] }),
      course("B", { hours: 60, equivalents: [["P"]] }),
    ]);
    expect(hoursOf(pair, new Set(["P", "Q"])).mandatoryLeft).toBe(60);
    expect(hoursOf(pair, new Set(["Q"])).mandatoryLeft).toBe(120);
  });
});

describe("fulfilmentsIn", () => {
  const of = (
    courses: CurriculumCourse[],
    done: string[],
    direct: string[] = done,
  ) =>
    Object.fromEntries(
      fulfilmentsIn(curriculum(courses), new Set(done), new Set(direct)),
    );
  const a = course("A", { equivalents: [["P", "Q"], ["R"]] });
  it("has no codes for a course taken itself, and leaves out what nothing fulfils", () => {
    expect(of([a], ["A", "R"])).toEqual({ A: [] });
    expect(of([a], ["P"])).toEqual({});
  });
  it("names the codes of the alternative that fulfils it", () => {
    expect(of([a], ["P", "Q"])).toEqual({ A: ["P", "Q"] });
    expect(of([a], ["R"])).toEqual({ A: ["R"] });
  });
  it("does not use again what the transcript says fulfilled another course", () => {
    const x = { equivalents: [["X"]] };
    expect(of([course("B", x), course("A", x)], ["X", "A"], ["X"])).toEqual({
      A: ["X"],
    });
  });
  it("names the course it counted, not one already used by the matrix", () => {
    expect(
      of(
        [course("A", { equivalents: [["X"], ["Y"]] }), course("X")],
        ["X", "Y"],
      ),
    ).toEqual({ X: [], A: ["Y"] });
  });
  it("counts a course an old record does not explain", () => {
    expect(of([a], ["A"], [])).toEqual({ A: [] });
  });
});

describe("pendingByLevel follows the same rule as the hours", () => {
  it("keeps pending the mandatory course whose only equivalent is a course of the matrix that counts for itself", () => {
    const c = curriculum([
      course("A", { equivalents: [["X"]] }),
      course("X", { mandatory: false }),
    ]);
    expect(
      pendingByLevel(c, new Set(["X"])).flatMap((l) =>
        l.courses.map((k) => k.code),
      ),
    ).toEqual(["A"]);
  });
});

describe("equivalents count one step, from what was taken (ADR 0031)", () => {
  const course = {
    code: "AAA0001",
    name: "A",
    hours: 60,
    suggestedTerm: 1,
    mandatory: true,
    unit: null,
    prerequisites: [],
    equivalents: [["BBB0001"]],
  };
  const curriculum = {
    degree: "Teste",
    code: "1/1",
    confidence: "official" as const,
    inForceFrom: null,
    optionalHours: null,
    minHoursPerTerm: null,
    maxHoursPerTerm: null,
    courses: [course],
  };
  const done = new Set(["BBB0001"]);

  it("does not count from a course that is only counted as fulfilled", () => {
    const direct = new Set<string>();
    expect(isDone(course, done, direct)).toBe(false);
    expect(fulfilledIn(curriculum, done, direct).size).toBe(0);
    expect(pendingByLevel(curriculum, done, direct)).toHaveLength(1);
    expect(hoursOf(curriculum, done, direct).mandatoryLeft).toBe(60);
  });

  it("counts from a course that was taken", () => {
    expect(fulfilledIn(curriculum, done, done).has("AAA0001")).toBe(true);
  });
});

describe("offerOf an activity", () => {
  const none = new Map();
  const offered = new Map([
    ["TCC1", { code: "TCC1", name: "TCC", sections: [{ campus: "gama" }] }],
  ]) as unknown as Parameters<typeof offerOf>[1];
  it("is not waited for when it has no section, whatever the coverage", () => {
    for (const coverage of ["loaded", "not-loaded", "unknown"] as const) {
      expect(offerOf("TCC1", none, ["gama"], coverage, true)).toBe("activity");
    }
  });
  it("is chosen like any course when it has a section", () => {
    expect(offerOf("TCC1", offered, ["gama"], "loaded", true)).toBe("open");
    expect(offerOf("TCC1", offered, ["darcy-ribeiro"], "loaded", true)).toBe(
      "other-campus",
    );
  });
});
