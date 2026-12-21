import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../src/adapters/unb/meeting-time";
import {
  type CriterionId,
  CRITERIA,
  NO_CONTEXT,
} from "../../src/criteria/criteria";
import { factsOf } from "../../src/criteria/facts";
import { breakdownOf, scoreOf } from "../../src/scoring/score";
import { weightsFromPoints } from "../../src/scoring/weights";

const ids = Object.keys(CRITERIA) as CriterionId[];
const facts = fc
  .array(fc.constantFrom("24M12", "35T23", "7M1234", "6N12", "2M5 2T1"), {
    minLength: 1,
    maxLength: 5,
  })
  .map((times) =>
    factsOf(
      times.map((time, i) => ({
        course: `C${i}`,
        id: "01",
        campus: "gama",
        professors: [],
        room: null,
        seats: null,
        ...parseMeetingTimes(time),
      })),
    ),
  );
const weights = fc
  .tuple(...ids.map(() => fc.nat(20)))
  .map((points) =>
    weightsFromPoints(Object.fromEntries(ids.map((id, i) => [id, points[i]]))),
  );

describe("score", () => {
  it("goes from 0 to 100 and equals the sum of its breakdown", () => {
    fc.assert(
      fc.property(facts, weights, (about, chosen) => {
        const score = scoreOf(about, NO_CONTEXT, chosen);
        const parts = breakdownOf(about, NO_CONTEXT, chosen);
        expect(score).toBeGreaterThanOrEqual(0);
        expect(score).toBeLessThanOrEqual(100.000001);
        expect(parts.reduce((sum, p) => sum + p.points, 0)).toBeCloseTo(score);
      }),
    );
  });
  it("only depends on how the weights compare, not on their size", () => {
    fc.assert(
      fc.property(facts, weights, fc.integer({ min: 2, max: 9 }), (f, w, k) => {
        const bigger = weightsFromPoints(
          Object.fromEntries(ids.map((id) => [id, w[id] * k])),
        );
        expect(scoreOf(f, NO_CONTEXT, bigger)).toBeCloseTo(
          scoreOf(f, NO_CONTEXT, w),
        );
      }),
    );
  });
});
