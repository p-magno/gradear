import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { NO_CONTEXT } from "../../src/criteria/criteria";
import { type Candidate, generateSchedules } from "../../src/engine/generate";
import {
  type WeekMask,
  EMPTY_WEEK,
  blocksIn,
  clashes,
  intersect,
  subtract,
  unite,
  weekOf,
} from "../../src/engine/week-mask";
import { withoutBlocked } from "../../src/planner/blocked";
import { plan } from "../../src/planner/plan";
import { weightsFromPoints } from "../../src/scoring/weights";

const HOURS = [
  ["08:00", "08:55"],
  ["08:55", "09:50"],
  ["10:00", "10:55"],
];
const SLOTS = [0, 1].flatMap((day) =>
  HOURS.map((_, block) => ({ day, block })),
);
const travelMinutes = () => 0;
const credits = { min: 1, max: 12 };

const slots = fc
  .subarray(SLOTS, { minLength: 1, maxLength: 5 })
  .map((taken) => weekOf(taken));
/** Few hours for many courses, so that the marks often leave no schedule. */
const lists: fc.Arbitrary<Candidate[]> = fc
  .array(
    fc.array(fc.subarray(SLOTS, { minLength: 1, maxLength: 2 }), {
      minLength: 1,
      maxLength: 3,
    }),
    { minLength: 1, maxLength: 4 },
  )
  .map((courses) =>
    courses.map((sections, c) => ({
      code: `C${c}`,
      credits: 4,
      sections: sections.map((taken, i) => ({
        course: `C${c}`,
        id: `${i}`,
        campus: "gama",
        meetings: taken.map(({ day, block }) => ({
          day,
          block,
          starts: HOURS[block][0],
          ends: HOURS[block][1],
        })),
        week: weekOf(taken),
        professors: [],
        room: null,
        seats: null,
      })),
    })),
  );
const pins: fc.Arbitrary<Record<string, string>> = fc.dictionary(
  fc.constantFrom("C0", "C1"),
  fc.constantFrom("0", "1"),
);

const sectionsOf = (candidates: readonly Candidate[]) =>
  candidates.flatMap(({ sections }) => sections);
const findIn = (courses: readonly Candidate[], required: readonly string[]) =>
  generateSchedules(
    courses,
    { credits, travelMinutes, required, keep: 1 },
    () => 0,
  ).found;

describe("the sections out of the hours the student cannot be in", () => {
  it("are exactly the ones with no class there, and the pinned ones", () => {
    fc.assert(
      fc.property(lists, slots, pins, (courses, blocked, pinned) => {
        const kept = withoutBlocked(courses, blocked, pinned);
        expect(kept.map(({ code }) => code)).toEqual(
          courses.map(({ code }) => code),
        );
        const stays = sectionsOf(kept);
        for (const section of sectionsOf(courses)) {
          const free = !clashes(section.week, blocked);
          const pin = pinned[section.course] === section.id;
          expect(stays.includes(section)).toBe(free || pin);
        }
      }),
    );
  });
  it("do not depend on the order of the marks, and marking twice changes nothing", () => {
    fc.assert(
      fc.property(lists, slots, slots, pins, (courses, one, two, pinned) => {
        const both = withoutBlocked(courses, unite(one, two), pinned);
        const apart = withoutBlocked(
          withoutBlocked(courses, two, pinned),
          one,
          pinned,
        );
        expect(apart).toEqual(both);
        expect(withoutBlocked(both, one, pinned)).toEqual(both);
        expect(withoutBlocked(courses, EMPTY_WEEK, pinned)).toEqual(courses);
      }),
    );
  });
});

/** Every part of these hours, as the slow and obvious search would try them. */
function partsOf(week: WeekMask): WeekMask[] {
  return SLOTS.filter((slot) => clashes(week, weekOf([slot]))).reduce<
    WeekMask[]
  >(
    (all, slot) => [...all, ...all.map((part) => unite(part, weekOf([slot])))],
    [EMPTY_WEEK],
  );
}

describe("the hours to free", () => {
  it("are every smallest set that lets a schedule appear, with how many it opens", () => {
    fc.assert(
      fc.property(
        lists,
        slots,
        fc.nat(4),
        pins,
        (courses, blocked, needed, pinned) => {
          const required = courses.slice(0, needed).map(({ code }) => code);
          const answer = plan(
            {
              candidates: withoutBlocked(courses, blocked, pinned),
              credits,
              required,
              keep: 1,
              weights: weightsFromPoints({}),
              context: NO_CONTEXT,
              blocked: { week: blocked, candidates: courses, pinned },
            },
            travelMinutes,
          );
          if (answer.found > 0) {
            expect(answer.freeing).toBeUndefined();
            return;
          }
          const useful = partsOf(blocked)
            .map((week) => ({
              week,
              found: findIn(
                withoutBlocked(courses, subtract(blocked, week), pinned),
                required,
              ),
            }))
            .filter(({ found }) => found > 0);
          const inside = (small: WeekMask, big: WeekMask) =>
            blocksIn(intersect(small, big)) === blocksIn(small);
          const least = useful.filter(
            ({ week }) =>
              !useful.some(
                (other) => other.week !== week && inside(other.week, week),
              ),
          );
          const text = (all: readonly { week: WeekMask; found: number }[]) =>
            all.map(({ week, found }) => `${week.join(".")}=${found}`).sort();
          const { releases, searched } = answer.freeing!;
          expect(searched).toBe(true);
          expect(releases).toHaveLength(Math.min(6, least.length));
          expect(text(least)).toEqual(expect.arrayContaining(text(releases)));
        },
      ),
      { numRuns: 500 },
    );
  });
});
