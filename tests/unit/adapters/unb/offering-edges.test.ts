import { describe, expect, it } from "vitest";
import { readOffering } from "../../../../src/adapters/unb/offering";

// Invented data.
const section = {
  id: "01",
  professors: [],
  meetingTimes: "24T23",
  campus: "gama",
  room: "S1",
  seats: { offered: 40, taken: 3 },
};
const read = (course: object, extra: object = {}) =>
  readOffering({
    schemaVersion: 1,
    university: "unb",
    term: "2027.1",
    collectedAt: "2026-12-19",
    courses: [
      {
        code: "TST0001",
        name: "CURSO INVENTADO",
        hours: 60,
        sections: [{ ...section, ...extra }],
        ...course,
      },
    ],
  });

describe("an offering at its edges", () => {
  it("does not list a course none of whose sections has a time", () => {
    const { courses, skipped } = read({}, { meetingTimes: "" });
    expect(courses).toEqual([]);
    expect(skipped).toHaveLength(1);
  });

  it("keeps a period of a single day", () => {
    const period = { start: "2027-03-15", end: "2027-03-15" };
    expect(read({}, { period }).courses[0].sections[0].period).toEqual(period);
  });

  it.each([
    { start: "2027-03", end: "2027-05" },
    { start: "2027-03-15", end: "2027-05" },
    { start: "2027-03", end: "2027-05-11" },
    { start: "11/05", end: "15/06" },
    { start: ["2027-03-15"], end: ["2027-05-11"] },
  ])("trusts only whole dates written as text: %j", (period) => {
    expect(read({}, { period }).courses[0].sections[0]).not.toHaveProperty(
      "period",
    );
  });

  it("starts a name with a capital even when it starts with a small word", () => {
    expect(read({ name: "A ARTE DE TESTAR" }).courses[0].name).toBe(
      "A Arte de Testar",
    );
  });
});
