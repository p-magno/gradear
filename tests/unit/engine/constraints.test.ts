import { describe, expect, it } from "vitest";
import {
  canTake,
  compatible,
  withinCredits,
} from "../../../src/engine/constraints";
import type { Meeting, Section } from "../../../src/engine/section";
import { weekOf } from "../../../src/engine/week-mask";

const ninetyMinutesApart = (a: string, b: string) => (a === b ? 0 : 90);

function section(campus: string, ...meetings: Meeting[]): Section {
  return withPeriod(undefined, campus, ...meetings);
}
function withPeriod(
  period: Section["period"],
  campus: string,
  ...meetings: Meeting[]
): Section {
  return {
    ...(period && { period }),
    course: "ED1",
    id: "01",
    campus,
    meetings,
    week: weekOf(meetings),
    professors: [],
    room: null,
    seats: null,
  };
}
function meeting(day: number, block: number, hours: string): Meeting {
  const [starts, ends] = hours.split("-");
  return { day, block, starts, ends };
}

describe("compatible", () => {
  const gamaUntilNoon = section("gama", meeting(0, 3, "10:55-11:50"));

  it("refuses two sections that take the same block", () => {
    expect(compatible(gamaUntilNoon, gamaUntilNoon, ninetyMinutesApart)).toBe(
      false,
    );
  });
  it("accepts neighbouring blocks on the same campus", () => {
    const next = section("gama", meeting(0, 4, "12:00-12:55"));
    expect(compatible(gamaUntilNoon, next, ninetyMinutesApart)).toBe(true);
  });
  it("refuses another campus when there is no time to travel", () => {
    const tooSoon = section("darcy-ribeiro", meeting(0, 5, "12:55-13:50"));
    expect(compatible(gamaUntilNoon, tooSoon, ninetyMinutesApart)).toBe(false);
    expect(compatible(tooSoon, gamaUntilNoon, ninetyMinutesApart)).toBe(false);
  });
  it("accepts another campus when the gap is exactly the travel time", () => {
    const inTime = section("darcy-ribeiro", meeting(0, 6, "13:20-14:15"));
    expect(compatible(gamaUntilNoon, inTime, ninetyMinutesApart)).toBe(true);
  });
  it("accepts another campus on another day", () => {
    const tomorrow = section("darcy-ribeiro", meeting(1, 5, "12:55-13:50"));
    expect(compatible(gamaUntilNoon, tomorrow, ninetyMinutesApart)).toBe(true);
  });
  it("uses the time of the trip actually made, whatever the order of the arguments", () => {
    const slowWayBack = (from: string) => (from === "gama" ? 30 : 90);
    const anHourLater = section("darcy-ribeiro", meeting(0, 5, "12:50-13:45"));
    expect(compatible(gamaUntilNoon, anHourLater, slowWayBack)).toBe(true);
    expect(compatible(anHourLater, gamaUntilNoon, slowWayBack)).toBe(true);
  });
  it("looks at every meeting, not only the first", () => {
    const twice = section(
      "darcy-ribeiro",
      meeting(2, 0, "08:00-08:55"),
      meeting(0, 5, "12:55-13:50"),
    );
    expect(compatible(gamaUntilNoon, twice, ninetyMinutesApart)).toBe(false);
  });
});

describe("canTake", () => {
  const passed = new Set(["CALC1", "APC"]);
  const course = (code: string, ...prerequisites: string[][]) => ({
    code,
    prerequisites,
  });

  it("accepts a course with no prerequisite", () => {
    expect(canTake(course("MD1"), passed)).toBe(true);
  });
  it("refuses a course already passed", () => {
    expect(canTake(course("APC"), passed)).toBe(false);
  });
  it("needs every course of one alternative", () => {
    expect(canTake(course("ED1", ["APC", "CALC1"]), passed)).toBe(true);
    expect(canTake(course("ED1", ["APC", "MD1"]), passed)).toBe(false);
  });
  it("is satisfied by any alternative", () => {
    expect(canTake(course("ED1", ["MD1"], ["APC"]), passed)).toBe(true);
  });
});

describe("withinCredits", () => {
  it.each([
    [15, false],
    [16, true],
    [20, true],
    [24, true],
    [25, false],
  ])("%i credits in a 16 to 24 range: %s", (credits, expected) => {
    expect(withinCredits(credits, { min: 16, max: 24 })).toBe(expected);
  });
});

describe("compatible with a period", () => {
  const slot = meeting(0, 3, "10:55-11:50");
  const early = { start: "2027-03-15", end: "2027-05-11" };
  const during = { start: "2027-05-01", end: "2027-07-16" };
  const late = { start: "2027-05-12", end: "2027-07-16" };
  const touching = { start: "2027-05-11", end: "2027-07-16" };
  const at = (period: Section["period"]) => withPeriod(period, "gama", slot);

  it("accepts the same time when the periods do not meet", () => {
    expect(compatible(at(early), at(late), ninetyMinutesApart)).toBe(true);
    expect(compatible(at(late), at(early), ninetyMinutesApart)).toBe(true);
  });
  it("refuses the same time when the periods overlap", () => {
    expect(compatible(at(early), at(during), ninetyMinutesApart)).toBe(false);
  });
  it("refuses it when one period starts on the day the other ends", () => {
    expect(compatible(at(early), at(touching), ninetyMinutesApart)).toBe(false);
  });
  it("refuses it when one period holds the other", () => {
    const inside = { start: "2027-04-01", end: "2027-04-02" };
    expect(compatible(at(early), at(inside), ninetyMinutesApart)).toBe(false);
  });
  it("counts a section with no period as the whole term", () => {
    expect(compatible(at(early), at(undefined), ninetyMinutesApart)).toBe(
      false,
    );
    expect(compatible(at(undefined), at(late), ninetyMinutesApart)).toBe(false);
  });
  it("also lets two periods that do not meet share a tight trip between campuses", () => {
    const darcy = withPeriod(
      late,
      "darcy-ribeiro",
      meeting(0, 4, "12:00-12:55"),
    );
    expect(compatible(at(early), darcy, ninetyMinutesApart)).toBe(true);
    expect(compatible(at(during), darcy, ninetyMinutesApart)).toBe(false);
  });
});
