import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  type Context,
  CRITERIA,
  NO_CONTEXT,
} from "../../src/criteria/criteria";
import { factsOf } from "../../src/criteria/facts";
import type { Section } from "../../src/engine/section";
import type { Curriculum } from "../../src/curriculum/read";
import { lockedIn, opensOf } from "../../src/curriculum/unlocks";

const CODES = ["A", "B", "C", "D", "E", "F"];
const some = fc.uniqueArray(fc.constantFrom(...CODES), {
  minLength: 1,
  maxLength: 3,
});
/** Any graph, cycles and courses that ask for themselves included. */
const curriculum: fc.Arbitrary<Curriculum> = fc
  .tuple(
    ...CODES.map((code) =>
      fc.record({
        code: fc.constant(code),
        name: fc.constant(`Nome ${code}`),
        hours: fc.constant(60),
        suggestedTerm: fc.option(fc.integer({ min: 1, max: 4 })),
        mandatory: fc.boolean(),
        unit: fc.constant(null),
        prerequisites: fc.array(some, { maxLength: 3 }),
        equivalents: fc.constant([]),
      }),
    ),
  )
  .map((courses) => ({
    degree: "Engenharia",
    code: "1/1",
    confidence: "official",
    inForceFrom: null,
    optionalHours: null,
    minHoursPerTerm: null,
    maxHoursPerTerm: null,
    courses,
  }));
const passed = fc.subarray(CODES).map((codes) => new Set(codes));
const catalog = { source: null, courses: new Map() };

describe("lockedIn and opensOf", () => {
  it("only name pending mandatory courses, each once and never the course itself", () => {
    fc.assert(
      fc.property(curriculum, passed, (matrix, done) => {
        const locked = lockedIn(matrix, catalog, done);
        const pending = matrix.courses
          .filter((c) => c.mandatory && !done.has(c.code))
          .map((c) => c.code);
        for (const code of CODES) {
          const { now, later } = opensOf(code, locked);
          const all = [...now, ...later];
          expect(new Set(all).size).toBe(all.length);
          expect(all).not.toContain(code);
          expect(pending).toEqual(expect.arrayContaining(all));
        }
      }),
    );
  });

  it("contain the chain of everything they open", () => {
    fc.assert(
      fc.property(curriculum, passed, (matrix, done) => {
        const locked = lockedIn(matrix, catalog, done);
        const chain = (code: string) => {
          const { now, later } = opensOf(code, locked);
          return [...now, ...later];
        };
        for (const code of CODES) {
          const all = [...chain(code), code];
          for (const next of chain(code)) {
            expect(all).toEqual(expect.arrayContaining(chain(next)));
          }
        }
      }),
    );
  });

  it("agree with passing the course: what opens now is no longer locked", () => {
    fc.assert(
      fc.property(curriculum, passed, (matrix, done) => {
        const locked = lockedIn(matrix, catalog, done);
        for (const code of CODES.filter((c) => !done.has(c))) {
          const after = lockedIn(matrix, catalog, new Set([...done, code]));
          const left = new Set(after.map((c) => c.code));
          const freed = locked
            .map((c) => c.code)
            .filter((c) => c !== code && !left.has(c));
          expect(opensOf(code, locked).now).toEqual(freed);
        }
      }),
    );
  });

  it("agree with the criterion about a schedule of that one course", () => {
    fc.assert(
      fc.property(curriculum, passed, (matrix, done) => {
        const locked = lockedIn(matrix, catalog, done);
        const context: Context = {
          ...NO_CONTEXT,
          locked: locked.map(({ ways }) => ways),
        };
        fc.pre(locked.length > 0);
        for (const course of CODES) {
          const facts = factsOf([
            { course, meetings: [] } as unknown as Section,
          ]);
          expect(CRITERIA.unlocks.measure(facts, context)).toBeCloseTo(
            opensOf(course, locked).now.length / locked.length,
          );
        }
      }),
    );
  });
});
