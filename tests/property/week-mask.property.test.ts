import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../src/adapters/unb/meeting-time";
import type { Meeting } from "../../src/engine/section";
import { clashes } from "../../src/engine/week-mask";

const part = fc
  .tuple(
    fc.uniqueArray(fc.constantFrom(..."234567"), { minLength: 1 }),
    fc.constantFrom(["M", "12345"], ["T", "123456"], ["N", "1234"]),
  )
  .chain(([days, [shift, blocks]]) =>
    fc
      .uniqueArray(fc.constantFrom(...blocks), { minLength: 1 })
      .map((taken) => `${days.join("")}${shift}${taken.join("")}`),
  );
const code = fc
  .array(part, { minLength: 1, maxLength: 3 })
  .map((p) => p.join(" "));

/** The slow, obvious answer: compare the clock of every pair of meetings. */
function overlapOnTheClock(
  a: readonly Meeting[],
  b: readonly Meeting[],
): boolean {
  return a.some((x) =>
    b.some((y) => x.day === y.day && x.starts < y.ends && y.starts < x.ends),
  );
}

describe("clash by bit mask", () => {
  it("agrees with comparing the hours one by one", () => {
    fc.assert(
      fc.property(code, code, (a, b) => {
        const first = parseMeetingTimes(a);
        const second = parseMeetingTimes(b);
        expect(clashes(first.week, second.week)).toBe(
          overlapOnTheClock(first.meetings, second.meetings),
        );
      }),
      { numRuns: 500 },
    );
  });
  it("does not depend on the order of the two sections", () => {
    fc.assert(
      fc.property(code, code, (a, b) => {
        const [x, y] = [parseMeetingTimes(a).week, parseMeetingTimes(b).week];
        expect(clashes(x, y)).toBe(clashes(y, x));
      }),
    );
  });
  it("always finds a section clashing with itself", () => {
    fc.assert(
      fc.property(code, (a) => {
        const { week } = parseMeetingTimes(a);
        expect(clashes(week, week)).toBe(true);
      }),
    );
  });
});
