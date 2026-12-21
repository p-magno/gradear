import { describe, expect, it } from "vitest";
import {
  curriculumCodeIn,
  degreesOf,
  findCurriculum,
  readCurricula,
  refusedIn,
} from "../../../src/curriculum/read";

const course = (code: string, extra: object = {}) => ({
  code,
  name: "CÁLCULO 1",
  hours: 90,
  suggestedTerm: 1,
  mandatory: true,
  prerequisites: [],
  equivalents: [],
  ...extra,
});
const file = (code: string, extra: object = {}) => ({
  degree: "ENGENHARIA DE SOFTWARE",
  code,
  minHoursPerTerm: 120,
  maxHoursPerTerm: 450,
  courses: [course("MAT0025")],
  ...extra,
});

describe("readCurricula", () => {
  it("reads the contract of gradear-dados and writes the names in title case", () => {
    const [read] = readCurricula({ curricula: [file("6360/2")] });
    expect(read).toMatchObject({
      degree: "Engenharia de Software",
      code: "6360/2",
      inForceFrom: null,
      optionalHours: null,
      minHoursPerTerm: 120,
    });
    expect(read.courses[0]).toMatchObject({
      code: "MAT0025",
      name: "Cálculo 1",
      mandatory: true,
    });
  });

  it.each([null, undefined, 3, "x", [], {}, { curricula: "x" }])(
    "gives nothing for %j",
    (data) => {
      expect(readCurricula(data)).toEqual([]);
    },
  );

  it("refuses a curriculum that is not one, instead of failing", () => {
    const read = readCurricula({
      curricula: [file("sem-codigo"), file("6360/2"), { code: "6360/3" }, 7],
    });
    expect(read.map(({ code }) => code)).toEqual(["6360/2"]);
  });

  it.each([
    ["courses that are not a list", { courses: "x" }],
    ["no courses", { courses: [] }],
    ["a course with a bad code", { courses: [course("MAT0025"), course("x")] }],
    ["a course with no hours", { courses: [course("MAT0025", { hours: 0 })] }],
    ["a course that is null", { courses: [course("MAT0025"), null] }],
  ])(
    "refuses the whole curriculum with %s, never an empty or short one",
    (_n, extra) => {
      const data = { curricula: [file("6360/2", extra), file("6360/1")] };
      expect(readCurricula(data).map(({ code }) => code)).toEqual(["6360/1"]);
      expect(refusedIn(data)).toEqual(["6360/2"]);
    },
  );

  it("keeps the unit of a course when the build tells it", () => {
    const [read] = readCurricula({
      curricula: [
        file("6360/2", {
          courses: [
            course("MAT0025", { unit: "INSTITUTO DE MATEMÁTICA" }),
            course("MAT0026"),
          ],
        }),
      ],
    });
    expect(read.courses.map(({ unit }) => unit)).toEqual([
      "INSTITUTO DE MATEMÁTICA",
      null,
    ]);
  });

  it("keeps the alternatives that are made of course codes only", () => {
    const [read] = readCurricula({
      curricula: [
        file("6360/2", {
          courses: [
            course("MAT0026", {
              prerequisites: [["MAT0025"], ["bad"], "x"],
              equivalents: [["EST0023", "MAT0071"], []],
              suggestedTerm: 0,
              mandatory: "yes",
            }),
          ],
        }),
      ],
    });
    expect(read.courses[0]).toMatchObject({
      prerequisites: [["MAT0025"]],
      equivalents: [["EST0023", "MAT0071"]],
      suggestedTerm: null,
      mandatory: false,
    });
  });

  it("drops a whole alternative that has an unreadable code, never shortens it", () => {
    const [read] = readCurricula({
      curricula: [
        file("6360/2", {
          courses: [
            course("MAT0026", {
              equivalents: [["EST0023", "bad"], ["MAT0071"], ["EST0024", 7]],
              prerequisites: [["MAT0025", null]],
            }),
          ],
        }),
      ],
    });
    expect(read.courses[0].equivalents).toEqual([["MAT0071"]]);
    expect(read.courses[0].prerequisites).toEqual([]);
  });

  it("accepts the optional fields as a year, a text or a number of hours", () => {
    const [a, b] = readCurricula({
      curricula: [
        file("6360/2", { effectiveFrom: "2019.1", minElectiveHours: 120 }),
        file("6360/1", { effectiveFrom: 2010, minElectiveHours: -3 }),
      ],
    });
    expect(a).toMatchObject({ inForceFrom: 2019, optionalHours: 120 });
    expect(b).toMatchObject({ inForceFrom: 2010, optionalHours: null });
  });

  it("reads confidence and defaults to official when missing or invalid", () => {
    const read = readCurricula({
      curricula: [
        file("6360/1", { confidence: "official" }),
        file("6360/2", { confidence: "hours-match" }),
        file("6360/3", { confidence: "unconfirmed" }),
        file("6360/4", { confidence: "unknown" }),
        file("6360/5"),
      ],
    });
    const byCode = new Map(read.map((item) => [item.code, item.confidence]));
    expect(byCode.get("6360/1")).toBe("official");
    expect(byCode.get("6360/2")).toBe("hours-match");
    expect(byCode.get("6360/3")).toBe("unconfirmed");
    expect(byCode.get("6360/4")).toBe("official");
    expect(byCode.get("6360/5")).toBe("official");
  });
});

describe("degreesOf", () => {
  const curricula = readCurricula({
    curricula: [
      file("6360/1"),
      file("6360/2"),
      file("6289/2", { degree: "ENGENHARIA ELETRÔNICA" }),
      file("6360/3", { effectiveFrom: "2008.1" }),
    ],
  });

  it("groups by degree in alphabetical order", () => {
    expect(degreesOf(curricula).map(({ name }) => name)).toEqual([
      "Engenharia de Software",
      "Engenharia Eletrônica",
    ]);
  });

  it("puts the version in force first: by year, else by version number", () => {
    const software = degreesOf(curricula).find(
      ({ name }) => name === "Engenharia de Software",
    );
    expect(software?.versions.map(({ code }) => code)).toEqual([
      "6360/3",
      "6360/2",
      "6360/1",
    ]);
  });
});

describe("curriculumCodeIn", () => {
  it.each([
    ["6360/2 - 2019.1", "6360/2"],
    ["60836 / 3", "60836/3"],
    ["sem número", undefined],
    ["", undefined],
    [undefined, undefined],
  ])("reads %j as %j", (text, code) => {
    expect(curriculumCodeIn(text)).toBe(code);
  });
});

describe("findCurriculum", () => {
  const curricula = readCurricula({ curricula: [file("6360/2")] });
  it("finds by code and says nothing when it is not there", () => {
    expect(findCurriculum(curricula, "6360/2")?.code).toBe("6360/2");
    expect(findCurriculum(curricula, "6360/9")).toBeUndefined();
    expect(findCurriculum(curricula, null)).toBeUndefined();
  });
});
