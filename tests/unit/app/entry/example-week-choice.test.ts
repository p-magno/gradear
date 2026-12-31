import { afterEach, describe, expect, it, vi } from "vitest";
import { readOffering } from "../../../../src/adapters/unb/offering";
import { exampleWeek, mostTold } from "../../../../src/app/entry/example-week";

// Invented offering: each course has one section.
const offering = (
  ...courses: [code: string, meetingTimes: string, campus?: string][]
) =>
  readOffering({
    schemaVersion: 1,
    university: "unb",
    term: "2027.1",
    collectedAt: "2026-12-19",
    courses: courses.map(([code, meetingTimes, campus = "gama"]) => ({
      code,
      name: code,
      hours: 60,
      sections: [
        {
          id: "01",
          professors: ["ANA INVENTADA"],
          meetingTimes,
          campus,
          room: "S1",
          seats: { offered: 40, taken: 0 },
        },
      ],
    })),
  });
const codes = (week: ReturnType<typeof exampleWeek>) =>
  week?.picks.map((pick) => pick.course).sort();

/** MAT comes first on the list, TST has more courses. */
const twoDepartments = offering(
  ["MAT0001", "2M12"],
  ["TST0001", "3M12"],
  ["TST0002", "4M12"],
);
/** Most courses of the list are of a department that is at another campus. */
const elsewhere = offering(
  ["MAT0001", "2M12"],
  ["TST0001", "3M12", "darcy-ribeiro"],
  ["TST0002", "4M12", "darcy-ribeiro"],
);
const opinions = () => [{}] as never;

afterEach(() => vi.restoreAllMocks());

describe("the department of the example", () => {
  it("is the one with most courses, wherever it is on the list", () => {
    expect(codes(exampleWeek(twoDepartments, ["gama"], [], 32))).toEqual([
      "TST0001",
      "TST0002",
    ]);
    expect(mostTold(twoDepartments, ["gama"], { opinions })).toEqual([
      "TST0001",
      "TST0002",
    ]);
  });

  it("is counted only among the courses at an accepted campus", () => {
    expect(codes(exampleWeek(elsewhere, ["gama"], [], 32))).toEqual([
      "MAT0001",
    ]);
    expect(mostTold(elsewhere, ["gama"], { opinions })).toEqual(["MAT0001"]);
  });
});

describe("the week of the example", () => {
  it("ignores a course still to take that is not on offer", () => {
    expect(
      codes(exampleWeek(twoDepartments, ["gama"], ["XYZ9999"], 32)),
    ).toEqual(["TST0001", "TST0002"]);
  });

  it("leaves out a course that clashes with the ones already in", () => {
    const clashing = offering(["TST0001", "2M12"], ["TST0002", "2M12"]);
    expect(codes(exampleWeek(clashing, ["gama"], [], 32))).toHaveLength(1);
  });

  it("shows a better set of courses found after the first one tried", () => {
    const sixCourses = offering(
      ["TST0001", "7N34"],
      ["TST0002", "2M12"],
      ["TST0003", "3M12"],
      ["TST0004", "4M12"],
      ["TST0005", "5M12"],
      ["TST0006", "6M12"],
    );
    expect(codes(exampleWeek(sixCourses, ["gama"], [], 32))).toEqual([
      "TST0002",
      "TST0003",
      "TST0004",
      "TST0005",
      "TST0006",
    ]);
  });

  it("gives up instead of blocking the screen when the time is over", () => {
    let now = 0;
    vi.spyOn(Date, "now").mockImplementation(() => (now += 1000));
    expect(exampleWeek(twoDepartments, ["gama"], [], 32)).toBeNull();
  });
});

it("keeps the example under the current limit", () => {
  expect(codes(exampleWeek(twoDepartments, ["gama"], [], 4))).toHaveLength(1);
});
