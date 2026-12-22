import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { generateSchedules } from "../../src/engine/generate";
import type { Candidate } from "../../src/engine/generate";
import { candidatesWith } from "../../src/equivalents/candidates";
import { section, worldOf } from "../unit/equivalents/world";

const WANTED = ["X0", "X1", "X2"];
const OTHERS = ["Y0", "Y1", "Y2"];
const travelMinutes = (a: string, b: string) => (a === b ? 0 : 90);

const alternatives = fc.array(
  fc.uniqueArray(fc.constantFrom(...OTHERS), { minLength: 1, maxLength: 2 }),
  { maxLength: 3 },
);
const scenario = fc.record({
  equivalents: fc.tuple(
    fc.option(alternatives),
    fc.option(alternatives),
    fc.option(alternatives),
  ),
  offered: fc.uniqueArray(fc.constantFrom(...OTHERS, ...WANTED), {
    minLength: 1,
  }),
  accepted: fc.array(
    fc.constantFrom(...OTHERS, "Y0+Y1", "Y1+Y2", "NOPE1", ...WANTED),
    { maxLength: 6 },
  ),
  wanted: fc.uniqueArray(fc.constantFrom(...WANTED, ...OTHERS), {
    minLength: 1,
  }),
  required: fc.uniqueArray(fc.constantFrom(...WANTED), { maxLength: 2 }),
  pinned: fc.uniqueArray(fc.constantFrom(...WANTED), { maxLength: 1 }),
  completed: fc.option(
    fc.uniqueArray(fc.constantFrom(...OTHERS, ...WANTED), { maxLength: 3 }),
  ),
});

const build = (s: {
  equivalents: (string[][] | null)[];
  offered: string[];
  accepted: string[];
  wanted: string[];
  required: string[];
  pinned: string[];
  completed: string[] | null;
}) => {
  const world = worldOf(
    ...WANTED.map((code, i) => ({
      code,
      equivalents: s.equivalents[i],
      sections: s.offered.includes(code) ? ["gama", "gama"] : [],
    })),
    ...OTHERS.map((code) => ({
      code,
      sections: s.offered.includes(code) ? ["darcy-ribeiro", "gama"] : [],
    })),
  );
  const base: Candidate[] = s.wanted
    .filter((code) => s.offered.includes(code))
    .map((code) => ({
      code,
      credits: 4,
      sections: [section(code, "1"), section(code, "2")],
    }));
  const pinned = Object.fromEntries(
    s.pinned.map((code) => [code, `${code}-1`]),
  );
  const completed = s.completed && new Set(s.completed);
  const built = candidatesWith(base, s.accepted, {
    ...world,
    wanted: s.wanted,
    required: s.required,
    pinned,
    completed,
  });
  const { schedules } = generateSchedules(
    built.candidates,
    {
      credits: { min: 0, max: 100 },
      travelMinutes,
      required: built.required,
      keep: 200,
    },
    () => 0,
  );
  return { world, built, schedules, completed };
};

describe("accepted alternatives in the schedules", () => {
  it("never put a course and an accepted alternative of it in the same schedule", () => {
    fc.assert(
      fc.property(scenario, (s) => {
        const { world, schedules } = build(s);
        for (const { picks } of schedules) {
          const taken = new Set(picks.map(({ course }) => course));
          for (const x of WANTED) {
            const list = world.catalog.courses.get(x)?.equivalents ?? [];
            const via = list.filter(
              (codes) =>
                codes.length === 1 &&
                s.accepted.includes(codes[0]) &&
                codes.every((c) => taken.has(c)),
            );
            if (taken.has(x)) expect(via).toEqual([]);
          }
        }
      }),
      { numRuns: 400 },
    );
  });

  it("never fulfil one course twice", () => {
    fc.assert(
      fc.property(scenario, (s) => {
        const { built, schedules } = build(s);
        const fulfils = new Map(
          built.candidates.map((c) => [c.code, c.fulfils ?? [c.code]]),
        );
        for (const { picks } of schedules) {
          const codes = [...new Set(picks.map(({ course }) => course))].flatMap(
            (course) => fulfils.get(course) ?? [],
          );
          expect(new Set(codes).size).toBe(codes.length);
        }
      }),
      { numRuns: 400 },
    );
  });

  it("show nothing the student did not accept", () => {
    fc.assert(
      fc.property(scenario, (s) => {
        const { schedules } = build(s);
        const allowed = new Set([...s.wanted, ...s.accepted]);
        for (const { picks } of schedules) {
          for (const { course } of picks) expect(allowed).toContain(course);
        }
      }),
      { numRuns: 400 },
    );
  });

  it("never take an alternative that counts for a pinned course, or one with no section", () => {
    fc.assert(
      fc.property(scenario, (s) => {
        const { world, built } = build(s);
        for (const { code, fulfils, sections } of built.candidates) {
          if (!s.wanted.includes(code)) {
            expect(sections.length).toBeGreaterThan(0);
            expect(s.accepted).toContain(code);
            for (const pin of s.pinned) expect(fulfils).not.toContain(pin);
            for (const x of fulfils ?? []) {
              const list = world.catalog.courses.get(x)?.equivalents ?? [];
              expect(list.some((codes) => codes.join() === code)).toBe(true);
            }
          }
        }
      }),
      { numRuns: 400 },
    );
  });

  it("always has what is required, by itself or by an alternative", () => {
    fc.assert(
      fc.property(scenario, (s) => {
        const { built, schedules } = build(s);
        const fulfils = new Map(
          built.candidates.map((c) => [c.code, c.fulfils ?? [c.code]]),
        );
        for (const { picks } of schedules) {
          const covered = new Set(
            picks.flatMap(({ course }) => fulfils.get(course) ?? []),
          );
          for (const code of built.required) expect(covered).toContain(code);
        }
      }),
      { numRuns: 400 },
    );
  });
});

describe("one step only", () => {
  it("never adds a course that is counted as fulfilled but was not taken", () => {
    fc.assert(
      fc.property(scenario, fc.subarray(OTHERS), (s, taken) => {
        const { world } = build(s);
        const completed = new Set(s.completed ?? []);
        const direct = new Set(taken.filter((code) => completed.has(code)));
        const built = candidatesWith([], s.accepted, {
          ...world,
          wanted: s.wanted,
          required: [],
          pinned: {},
          completed,
          direct,
        });
        for (const { code } of built.candidates) {
          expect(completed.has(code)).toBe(false);
        }
      }),
      { numRuns: 400 },
    );
  });
});
