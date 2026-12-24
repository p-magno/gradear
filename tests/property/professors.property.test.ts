import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { travelMinutes } from "../../src/adapters/unb/campus";
import { parseMeetingTimes } from "../../src/adapters/unb/meeting-time";
import { NO_CONTEXT } from "../../src/criteria/criteria";
import { plan } from "../../src/planner/plan";
import {
  type ProfessorChoices,
  avoidedIn,
  sectionsByChoice,
} from "../../src/planner/professors";
import { weightsFromTiers } from "../../src/scoring/weights";

const TIMES = ["24M12", "35M12", "6M12", "7M12", "24T23", "35T23"];
const PEOPLE = ["ANA", "BIA", "CAIO", "DORA"];
const CODES = ["MAT0001", "MAT0002", "MAT0003"];

const candidates = fc
  .tuple(
    ...CODES.map((course) =>
      fc
        .array(
          fc.record({
            time: fc.constantFrom(...TIMES),
            professors: fc.uniqueArray(fc.constantFrom(...PEOPLE), {
              maxLength: 2,
            }),
          }),
          { minLength: 1, maxLength: 4 },
        )
        .map((sections) => ({
          code: course,
          credits: 4,
          sections: sections.map(({ time, professors }, i) => ({
            course,
            id: `0${i + 1}`,
            campus: "gama",
            room: null,
            seats: null,
            professors,
            ...parseMeetingTimes(time),
          })),
        })),
    ),
  )
  .map((all) => [...all]);
const stances = fc.dictionary(
  fc.constantFrom(...PEOPLE),
  fc.constantFrom("want" as const, "avoid" as const),
);
const choices: fc.Arbitrary<ProfessorChoices> = fc.dictionary(
  fc.constantFrom(...CODES),
  stances,
);

describe("choosing professors", () => {
  it("only reorders: the same count, and nobody avoided before a clean week", () => {
    fc.assert(
      fc.property(candidates, choices, (all, chosen) => {
        const request = {
          candidates: all,
          credits: { min: 1, max: 32 },
          required: [],
          keep: 1000,
          weights: weightsFromTiers({ noWeekend: "A" }),
          context: NO_CONTEXT,
        };
        const before = plan(request, travelMinutes);
        const after = plan(
          { ...request, ...sectionsByChoice(all, chosen) },
          travelMinutes,
        );
        expect(after.found).toBe(before.found);
        expect(after.schedules).toHaveLength(before.schedules.length);
        const avoided = after.schedules.map(
          ({ picks }) => avoidedIn(picks, chosen).length > 0,
        );
        expect(avoided).toEqual([...avoided].sort());
      }),
    );
  });
});
