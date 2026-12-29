import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { NO_CONTEXT } from "../../src/criteria/criteria";
import { compatible } from "../../src/engine/constraints";
import { type Candidate, generateSchedules } from "../../src/engine/generate";
import { weekOf } from "../../src/engine/week-mask";
import { plan } from "../../src/planner/plan";
import { weightsFromPoints } from "../../src/scoring/weights";

const HOURS = [
  ["08:00", "08:55"],
  ["08:55", "09:50"],
  ["10:00", "10:55"],
];
const travelMinutes = (a: string, b: string) => (a === b ? 0 : 90);
const credits = { min: 1, max: 12 };

/** Few times for many courses, so that most lists have no schedule. */
const crowded: fc.Arbitrary<Candidate[]> = fc
  .array(
    fc.record({
      credits: fc.constantFrom(2, 4, 6),
      sections: fc.array(
        fc.record({
          campus: fc.constantFrom("gama", "gama", "gama", "darcy-ribeiro"),
          block: fc.nat(HOURS.length - 1),
        }),
        { minLength: 1, maxLength: 2 },
      ),
    }),
    { minLength: 2, maxLength: 5 },
  )
  .map((courses) =>
    courses.map((course, c) => ({
      code: `C${c}`,
      credits: course.credits,
      sections: course.sections.map(({ campus, block }, i) => {
        const [starts, ends] = HOURS[block];
        const meetings = [{ day: 0, block, starts, ends }];
        return {
          course: `C${c}`,
          id: `${i}`,
          campus,
          meetings,
          week: weekOf(meetings),
          professors: [],
          room: null,
          seats: null,
        };
      }),
    })),
  );

const codesOf = (courses: readonly Candidate[]) => courses.map((c) => c.code);
const findWith = (courses: readonly Candidate[], required: readonly string[]) =>
  generateSchedules(
    courses,
    { credits, travelMinutes, required, keep: 1 },
    () => 0,
  ).found;
const subsets = (codes: readonly string[]): string[][] =>
  codes.reduce<string[][]>(
    (all, code) => [...all, ...all.map((set) => [...set, code])],
    [[]],
  );

describe("the way out", () => {
  it("is every smallest set of courses to let go, with what each one opens", async () => {
    await fc.assert(
      fc.property(crowded, (courses) => {
        const required = codesOf(courses);
        const { found, drops, deadEnd } = plan(
          {
            candidates: courses,
            credits,
            required,
            keep: 1,
            weights: weightsFromPoints({}),
            context: NO_CONTEXT,
          },
          travelMinutes,
        );
        if (found > 0) {
          expect(drops).toEqual([]);
          expect(deadEnd).toBeUndefined();
          return;
        }
        const useful = subsets(required)
          .map((gone) => ({
            gone,
            opens: findWith(
              courses,
              required.filter((code) => !gone.includes(code)),
            ),
          }))
          .filter(({ opens }) => opens > 0);
        const least = Math.min(...useful.map(({ gone }) => gone.length));
        const smallest = useful
          .filter(({ gone }) => gone.length === least)
          .map(({ gone, opens }) => `${gone} ${opens}`);
        // Six at most: all of them right, and the screen knows when there are others.
        const told = drops.map((drop) => `${drop.courses} ${drop.found}`);
        expect(new Set(told).size).toBe(Math.min(6, smallest.length));
        expect(smallest).toEqual(expect.arrayContaining(told));
        expect(deadEnd!.more).toBe(smallest.length > 6);
        // A pair is told exactly when no two sections of it go together.
        const pairs = subsets(required)
          .filter((set) => set.length === 2)
          .filter(([a, b]) => {
            const of = (code: string) =>
              courses.find((c) => c.code === code)!.sections;
            return !of(a).some((x) =>
              of(b).some((y) => compatible(x, y, travelMinutes)),
            );
          });
        expect(
          deadEnd!.clashes.map((clash) => clash.courses.join()).sort(),
        ).toEqual(pairs.map((pair) => pair.join()).sort());
        const total = courses.reduce((sum, c) => sum + c.credits, 0);
        expect(deadEnd!.tooManyCredits).toBe(total > credits.max);
        expect(deadEnd!.together).toBe(
          pairs.length === 0 && total <= credits.max,
        );
        expect(deadEnd!.searched).toBe(true);
      }),
      { numRuns: 500 },
    );
  });
});
