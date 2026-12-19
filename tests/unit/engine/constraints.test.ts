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
  return {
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
