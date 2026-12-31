import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readOffering } from "../../../../src/adapters/unb/offering";
import { exampleWeek, mostTold } from "../../../../src/app/entry/example-week";

const offering = readOffering(
  JSON.parse(readFileSync("data/sample/offering.json", "utf8")),
);

describe("exampleWeek", () => {
  it("finds a week without clashes from the courses on offer", () => {
    const week = exampleWeek(offering, ["gama"], [], 32);
    expect(week).not.toBeNull();
    expect(week?.picks.length).toBeGreaterThan(1);
    const slots = week?.picks.flatMap((p) =>
      p.meetings.map((m) => `${m.day}-${m.block}`),
    );
    expect(new Set(slots).size).toBe(slots?.length);
    expect(week?.picks.every((p) => p.campus === "gama")).toBe(true);
  });

  it("starts from the courses the student still has to take", () => {
    const first = offering.courses
      .filter((c) => c.sections.some((s) => s.campus === "gama"))
      .at(-1)?.code as string;
    const week = exampleWeek(offering, ["gama"], [first], 32);
    expect(week?.picks.map((p) => p.course)).toContain(first);
  });

  it("shows the best week of a few sets of courses, the same one every time", () => {
    const week = exampleWeek(offering, ["gama"], [], 32);
    expect(week?.score).toBeGreaterThan(80);
    expect(exampleWeek(offering, ["gama"], [], 32)?.picks).toEqual(week?.picks);
  });

  it("keeps the pending courses in the week whatever the order tried", () => {
    const pending = ["FGA0313", "FGA0071"];
    const week = exampleWeek(offering, ["gama"], pending, 32);
    expect(week?.picks.map((p) => p.course)).toEqual(
      expect.arrayContaining(pending),
    );
  });

  it("gives nothing when no section is at an accepted campus", () => {
    expect(exampleWeek(offering, ["planaltina"], [], 32)).toBeNull();
    expect(
      exampleWeek({ ...offering, courses: [] }, ["gama"], [], 32),
    ).toBeNull();
  });
});

describe("mostTold", () => {
  type Offered = (typeof offering.courses)[number];
  const course = (code: string, campus = "gama"): Offered => ({
    ...offering.courses[0],
    code,
    sections: offering.courses[0].sections.map((section) => ({
      ...section,
      course: code,
      campus,
      professors: ["ANA INVENTADA"],
    })),
  });
  const run = (
    courses: readonly Offered[],
    comments: Record<string, number>,
    accepted: readonly string[] = ["gama"],
  ) =>
    mostTold({ ...offering, courses }, accepted, {
      opinions: (code) => Array(comments[code] ?? 0).fill({}),
    });
  const main = [course("FGA0001"), course("FGA0002"), course("FGA0003")];

  it("gives at most two courses, the most commented first", () => {
    expect(run(main, { FGA0001: 1, FGA0002: 3, FGA0003: 2 })).toEqual([
      "FGA0002",
      "FGA0003",
    ]);
  });

  it("leaves out who has no comment", () => {
    expect(run(main, { FGA0003: 1 })).toEqual(["FGA0003"]);
    expect(run(main, {})).toEqual([]);
  });

  it("only looks at the department with most courses", () => {
    expect(run([...main, course("MAT0001")], { MAT0001: 9 })).toEqual([]);
  });

  it("only takes an accepted campus that is known", () => {
    const courses = [
      ...main,
      course("FGA0004", "unknown"),
      course("FGA0005", "darcy-ribeiro"),
    ];
    expect(run(courses, { FGA0004: 2, FGA0005: 2, FGA0001: 1 })).toEqual([
      "FGA0001",
    ]);
    expect(run(main, { FGA0001: 1 }, ["planaltina"])).toEqual([]);
  });
});
