import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  type Candidate,
  type Rules,
  generateSchedules,
} from "../../src/engine/generate";
import type { Meeting, Section } from "../../src/engine/section";
import { compatible } from "../../src/engine/constraints";
import { weekOf } from "../../src/engine/week-mask";

const HOURS = [
  ["08:00", "08:55"],
  ["08:55", "09:50"],
  ["10:00", "10:55"],
  ["10:55", "11:50"],
];
const travelMinutes = (a: string, b: string) => (a === b ? 0 : 90);

const meeting: fc.Arbitrary<Meeting> = fc
  .record({ day: fc.nat(1), block: fc.nat(HOURS.length - 1) })
  .map(({ day, block }) => {
    const [starts, ends] = HOURS[block];
    return { day, block, starts, ends };
  });
const offering: fc.Arbitrary<Candidate[]> = fc
  .array(
    fc.record({
      credits: fc.constantFrom(2, 4, 6),
      /** Mostly the course itself; sometimes it counts as others, which may overlap. */
      fulfils: fc.option(
        fc.uniqueArray(fc.constantFrom("C0", "C1", "C2"), {
          minLength: 1,
          maxLength: 2,
        }),
        { freq: 3 },
      ),
      sections: fc.array(
        fc.record({
          campus: fc.constantFrom("gama", "darcy-ribeiro"),
          meetings: fc.array(meeting, { minLength: 1, maxLength: 2 }),
        }),
        { maxLength: 3 },
      ),
    }),
    { maxLength: 4 },
  )
  .map((courses) =>
    courses.map(({ credits, fulfils, sections }, c) => ({
      code: `C${c}`,
      credits,
      ...(fulfils && { fulfils }),
      sections: sections.map((s, i) => ({
        ...s,
        course: `C${c}`,
        id: `C${c}-${i}`,
        week: weekOf(s.meetings),
        professors: [],
        room: null,
        seats: null,
      })),
    })),
  );
const rulesFor = fc
  .record({
    min: fc.nat(8),
    span: fc.nat(12),
    required: fc.uniqueArray(fc.constantFrom("C0", "C1"), { maxLength: 1 }),
    keep: fc.integer({ min: 1, max: 5 }),
  })
  .map(({ min, span, required, keep }): Rules => ({
    credits: { min, max: min + span },
    travelMinutes,
    required,
    keep,
  }));

/** Written apart from the engine, so that a mistake there cannot hide here. */
function fitTogether(a: Section, b: Section): boolean {
  const clock = (time: string) =>
    Number(time.slice(0, 2)) * 60 + Number(time.slice(3));
  const pause = a.campus === b.campus ? 0 : 90;
  return !a.meetings.some((x) =>
    b.meetings.some(
      (y) =>
        x.day === y.day &&
        clock(x.starts) < clock(y.ends) + pause &&
        clock(y.starts) < clock(x.ends) + pause,
    ),
  );
}

/** Every subset, with no pruning: slow, and easy to believe. */
function bruteForce(courses: Candidate[], rules: Rules): Section[][] {
  let sets: { codes: string[]; credits: number; picks: Section[] }[] = [
    { codes: [], credits: 0, picks: [] },
  ];
  for (const { code, credits, fulfils, sections } of courses) {
    sets = sets.flatMap((set) => [
      set,
      ...sections.map((s) => ({
        codes: [...set.codes, ...(fulfils ?? [code])],
        credits: set.credits + credits,
        picks: [...set.picks, s],
      })),
    ]);
  }
  return sets
    .filter(
      ({ codes, credits, picks }) =>
        picks.length > 0 &&
        new Set(codes).size === codes.length &&
        credits >= rules.credits.min &&
        credits <= rules.credits.max &&
        rules.required.every((code) => codes.includes(code)) &&
        picks.every((a, i) =>
          picks.slice(i + 1).every((b) => fitTogether(a, b)),
        ),
    )
    .map(({ picks }) => picks);
}
const key = (picks: readonly Section[]) => picks.map((s) => s.id).join("+");
const score = (picks: readonly Section[]) =>
  picks.reduce((sum, s) => sum + s.id.charCodeAt(1) * 7 + s.meetings[0].day, 0);

describe("generateSchedules", () => {
  it("finds exactly what trying every subset finds", () => {
    fc.assert(
      fc.property(offering, rulesFor, (courses, rules) => {
        const expected = bruteForce(courses, rules).map(key).sort();
        const { schedules, found } = generateSchedules(
          courses,
          { ...rules, keep: 1000 },
          score,
        );
        expect(schedules.map(({ picks }) => key(picks)).sort()).toEqual(
          expected,
        );
        expect(found).toBe(expected.length);
      }),
      { numRuns: 500 },
    );
  });
  it("keeps the same scores as sorting them all and cutting", () => {
    fc.assert(
      fc.property(offering, rulesFor, (courses, rules) => {
        const all = bruteForce(courses, rules).map(score);
        const { schedules } = generateSchedules(courses, rules, score);
        expect(schedules.map((s) => s.score)).toEqual(
          all.sort((a, b) => b - a).slice(0, rules.keep),
        );
      }),
      { numRuns: 500 },
    );
  });
});

describe("periods", () => {
  it("without a period the result is the one of the time and travel rules alone", () => {
    fc.assert(
      fc.property(offering, rulesFor, (courses, rules) => {
        const found = generateSchedules(courses, rules, () => 0).found;
        const ways = (picks: Section[]) =>
          picks.reduce((n, { ways = 1 }) => n * ways, 1);
        expect(found).toBe(
          bruteForce(courses, rules).reduce((n, p) => n + ways(p), 0),
        );
      }),
    );
  });
});

describe("periods and weekdays", () => {
  const dayNumber = fc.integer({ min: 0, max: 40 });
  const iso = (n: number) =>
    new Date(Date.UTC(2027, 4, 1 + n)).toISOString().slice(0, 10);
  const blockOf = fc.integer({ min: 0, max: 3 });
  it("agrees with a day by day check", () => {
    fc.assert(
      fc.property(
        fc.tuple(dayNumber, dayNumber, dayNumber, dayNumber),
        fc.integer({ min: 0, max: 5 }),
        fc.option(blockOf),
        fc.boolean(),
        ([a, b, c, d], weekday, otherBlock, sameCampus) => {
          const [s1, e1] = [Math.min(a, b), Math.max(a, b)];
          const [s2, e2] = [Math.min(c, d), Math.max(c, d)];
          const make = (
            n1: number,
            n2: number,
            block: number,
            campus: string,
          ): Section => {
            const [starts, ends] = HOURS[block];
            const meetings = [{ day: weekday, block, starts, ends }];
            return {
              course: "C",
              id: "1",
              campus,
              meetings,
              week: weekOf(meetings),
              period: { start: iso(n1), end: iso(n2) },
              professors: [],
              room: null,
              seats: null,
            };
          };
          const first = make(s1, e1, 0, "gama");
          const second = make(
            s2,
            e2,
            otherBlock ?? 0,
            sameCampus ? "gama" : "darcy-ribeiro",
          );
          const conflictWhole = !compatible(
            { ...first, period: undefined },
            { ...second, period: undefined },
            travelMinutes,
          );
          let meet = false;
          for (let n = Math.max(s1, s2); n <= Math.min(e1, e2); n++) {
            const dow = (new Date(`${iso(n)}T00:00:00Z`).getUTCDay() + 6) % 7;
            if (dow === weekday) meet = true;
          }
          expect(compatible(first, second, travelMinutes)).toBe(
            !(conflictWhole && meet),
          );
        },
      ),
    );
  });
});
