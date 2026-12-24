import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../src/adapters/unb/meeting-time";
import { type CriterionId, CRITERIA } from "../../src/criteria/criteria";
import { factsOf } from "../../src/criteria/facts";
import type { Section } from "../../src/engine/section";

const code = fc
  .tuple(
    fc.uniqueArray(fc.constantFrom(..."234567"), { minLength: 1 }),
    fc.constantFrom("M12", "M345", "T1", "T2345", "T6", "N1234"),
  )
  .map(([days, rest]) => days.join("") + rest);
const picks: fc.Arbitrary<Section[]> = fc.array(
  fc
    .record({
      course: fc.constantFrom("A", "B", "C"),
      times: code,
      professors: fc.array(fc.constantFrom("ANA", "BIA", "CAIO")),
      seats: fc.option(fc.record({ offered: fc.nat(50), taken: fc.nat(60) })),
    })
    .map(({ times, ...rest }) => ({
      ...rest,
      id: "01",
      campus: "gama",
      room: null,
      ...parseMeetingTimes(times),
    })),
  { minLength: 1, maxLength: 6 },
);
const context = fc.record({
  shift: fc.constantFrom(null, "morning", "afternoon", "evening"),
  ratings: fc.constant(new Map([["ANA", { value: 0.9, reviews: 4 }]])),
  difficulty: fc.constant(new Map([["A", 0.9]])),
  passRates: fc
    .record({
      students: fc.nat(60),
      passed: fc.nat(60),
      withdrawn: fc.option(fc.nat(60), { nil: undefined }),
    })
    .map((rate) => new Map([["B", rate]])),
  seatsKnown: fc.boolean(),
  locked: fc.constant([[["B"]], [["A", "C"], ["D"]]]),
  avoid: code.map((c) => parseMeetingTimes(c).week),
});

describe.each(Object.keys(CRITERIA) as CriterionId[])("%s", (id) => {
  it("always gives a value from 0 to 1 and a sentence", () => {
    fc.assert(
      fc.property(picks, context, (sections, about) => {
        const facts = factsOf(sections);
        const value = CRITERIA[id].measure(facts, about);
        expect(value).toBeGreaterThanOrEqual(0);
        expect(value).toBeLessThanOrEqual(1);
        expect(CRITERIA[id].explain(facts, about)).toMatch(/^\S.*[^.\s]$/);
      }),
    );
  });
});
