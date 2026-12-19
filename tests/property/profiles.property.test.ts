import fc from "fast-check";
import { describe, expect, it } from "vitest";
import { QUESTIONS, quizResult } from "../../src/scoring/profiles";
import { CRITERION_IDS, TIERS } from "../../src/scoring/weights";

const picks = fc.tuple(...QUESTIONS.map((q) => fc.nat(q.options.length - 1)));

describe("quiz", () => {
  it("any answers give a valid tier list and a named Profile", () => {
    fc.assert(
      fc.property(picks, (list) => {
        const result = quizResult(list);
        expect(result.profile.name.length).toBeGreaterThan(0);
        for (const id of CRITERION_IDS)
          expect(Object.keys(TIERS)).toContain(result.tiers[id]);
        expect(quizResult(list)).toEqual(result);
      }),
    );
  });
});
