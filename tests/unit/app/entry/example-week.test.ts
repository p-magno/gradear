import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readOffering } from "../../../../src/adapters/unb/offering";
import { exampleWeek } from "../../../../src/app/entry/example-week";

const offering = readOffering(
  JSON.parse(readFileSync("data/sample/offering.json", "utf8")),
);

describe("exampleWeek", () => {
  it("finds a week without clashes from the courses on offer", () => {
    const week = exampleWeek(offering, ["gama"], []);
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
    const week = exampleWeek(offering, ["gama"], [first]);
    expect(week?.picks.map((p) => p.course)).toContain(first);
  });

  it("shows the best week of a few sets of courses, the same one every time", () => {
    const week = exampleWeek(offering, ["gama"], []);
    expect(week?.score).toBeGreaterThan(80);
    expect(exampleWeek(offering, ["gama"], [])?.picks).toEqual(week?.picks);
  });

  it("keeps the pending courses in the week whatever the order tried", () => {
    const pending = ["FGA0313", "FGA0071"];
    const week = exampleWeek(offering, ["gama"], pending);
    expect(week?.picks.map((p) => p.course)).toEqual(
      expect.arrayContaining(pending),
    );
  });

  it("gives nothing when no section is at an accepted campus", () => {
    expect(exampleWeek(offering, ["planaltina"], [])).toBeNull();
    expect(exampleWeek({ ...offering, courses: [] }, ["gama"], [])).toBeNull();
  });
});
