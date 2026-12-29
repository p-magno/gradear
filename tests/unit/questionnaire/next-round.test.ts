import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { nextRound } from "../../../src/questionnaire/next-round";

describe("the day an answer may show up", () => {
  it.each([
    ["on a Monday", "2026-12-28T15:00:00Z", "03/01"],
    [
      "on a Saturday, up to its last minute in Brasília",
      "2027-01-03T02:59:59Z",
      "03/01",
    ],
    [
      "on a Sunday, when the round may already have run",
      "2027-01-03T03:00:00Z",
      "10/01",
    ],
    [
      "on the last minute of a Sunday in Brasília",
      "2027-01-04T02:59:59Z",
      "10/01",
    ],
    ["across the end of a month", "2027-01-28T12:00:00Z", "31/01"],
  ])("is the next Sunday %s", (_when, now, day) => {
    expect(nextRound(new Date(now))).toBe(day);
  });

  it("is always a Sunday, from one to seven days ahead", () => {
    const DAY = 24 * 60 * 60 * 1000;
    fc.assert(
      fc.property(
        fc.integer({ min: Date.UTC(2026, 0, 1), max: Date.UTC(2035, 0, 1) }),
        (at) => {
          const here = new Date(at - 3 * 60 * 60 * 1000);
          const today = Date.UTC(
            here.getUTCFullYear(),
            here.getUTCMonth(),
            here.getUTCDate(),
          );
          const [day, month] = nextRound(new Date(at)).split("/").map(Number);
          const ahead = [1, 2, 3, 4, 5, 6, 7].filter((n) => {
            const then = new Date(today + n * DAY);
            return (
              then.getUTCDate() === day && then.getUTCMonth() + 1 === month
            );
          });
          expect(ahead).toHaveLength(1);
          expect(new Date(today + ahead[0] * DAY).getUTCDay()).toBe(0);
        },
      ),
    );
  });
});
