import type { Alternatives, Catalog } from "../adapters/unb/catalog";
import { keyOf } from "../equivalents/alternatives";
import { type Find, countsAs, sameName, withRenamed } from "./prerequisites";
import { normalizeName } from "../questionnaire/eligible";
import { pendingByLevel } from "./progress";
import type { Curriculum, CurriculumCourse } from "./read";

/** A mandatory course not passed yet that still misses a prerequisite. */
export interface Locked {
  readonly code: string;
  /** Each way to open it: the codes still to pass, all of them. */
  readonly ways: Ways;
}

export interface Opens {
  /** Passing this course is all that is missing. */
  readonly now: readonly string[];
  /** Also asks for another course, or for one that this one opens. */
  readonly later: readonly string[];
}

/**
 * Ways kept for one alternative. An internship asks for 29 courses, and each one with a couple of
 * equivalents would make more ways than the memory holds.
 */
const MOST_WAYS = 64;

/** The equivalents of the catalogue and of the Curriculum both count. */
function findIn(curriculum: Curriculum, catalog: Catalog): Find {
  const own = new Map(curriculum.courses.map((c) => [c.code, c]));
  const read = (code: string): ReturnType<Find> => {
    const [known, course] = [catalog.courses.get(code), own.get(code)];
    const first = known ?? course;
    return (
      first && {
        name: normalizeName(first.name),
        equivalents: [
          ...(known?.equivalents ?? []),
          ...(course?.equivalents ?? []),
        ],
      }
    );
  };
  const seen = new Map<string, ReturnType<Find>>();
  return (code) => {
    if (!seen.has(code)) seen.set(code, read(code));
    return seen.get(code);
  };
}

/** What a course asks for; null when nobody published it, which is never the same as nothing. */
function askedBy(
  { code, prerequisites }: CurriculumCourse,
  catalog: Catalog,
): Alternatives {
  return prerequisites.length > 0
    ? prerequisites
    : (catalog.courses.get(code)?.prerequisites ?? null);
}

type Ways = readonly (readonly string[])[];

/** Every choice of one way for each step, joined; only the first of each when they are too many. */
function combine(steps: readonly Ways[]): Ways {
  const total = steps.reduce((product, ways) => product * ways.length, 1);
  return steps.reduce<Ways>(
    (sofar, ways) =>
      sofar.flatMap((way) =>
        (total > MOST_WAYS ? ways.slice(0, 1) : ways).map((next) => [
          ...way,
          ...next,
        ]),
      ),
    [[]],
  );
}

/** One of each, and none that asks for everything another one asks and more. */
function distinct(ways: Ways): string[][] {
  const byKey = new Map<string, string[]>();
  for (const way of ways) {
    const codes = [...new Set(way)];
    const key = keyOf(codes);
    if (!byKey.has(key)) byKey.set(key, codes);
  }
  const all = [...byKey.values()];
  return all.filter(
    (way) =>
      !all.some(
        (other) =>
          other.length < way.length && other.every((c) => way.includes(c)),
      ),
  );
}

/**
 * The pending mandatory courses that cannot be taken yet, by semester, each with the ways to open
 * it (ADR 0045). Where the published list has a code from before, the way names the course that
 * stands for it: one of the Curriculum, or one of `taking`, what the student chose besides it. A
 * course whose prerequisites nobody published is left out: we do not know that it is locked.
 */
export function lockedIn(
  curriculum: Curriculum,
  catalog: Catalog,
  done: ReadonlySet<string>,
  direct: ReadonlySet<string> = done,
  taking: readonly string[] = [],
): Locked[] {
  const find = findIn(curriculum, catalog);
  const open = new Map(
    [...curriculum.courses.map(({ code }) => code), ...taking]
      .filter((code) => !done.has(code))
      .map((code) => [code, find(code)]),
  );
  /** What the student may still pass to have this code; the code itself when nothing else does. */
  const waysTo = (code: string): Ways => {
    const asked = find(code);
    const equivalents = (asked?.equivalents ?? [])
      .map((codes) => codes.filter((c) => !direct.has(c)))
      .filter((codes) => codes.every((c) => open.has(c)));
    const others = [...open].filter(
      ([c, known]) =>
        c !== code && (sameName(known, asked) || countsAs(known, code)),
    );
    const ways = [
      ...(open.has(code) ? [[code]] : []),
      ...others.map(([c]) => [c]),
      ...equivalents,
    ];
    return ways.length > 0 ? ways : [[code]];
  };
  return pendingByLevel(curriculum, done, direct)
    .flatMap(({ courses }) => courses)
    .flatMap((course) => {
      const asked = askedBy(course, catalog);
      if (!asked || asked.length === 0) return [];
      const have = withRenamed(asked, find, done, direct);
      const gaps = asked.map((all) => all.filter((c) => !have.has(c)));
      if (gaps.some((gap) => gap.length === 0)) return [];
      const ways = distinct(gaps.flatMap((gap) => combine(gap.map(waysTo))));
      return [
        {
          code: course.code,
          ways: ways.filter((way) => !way.includes(course.code)),
        },
      ];
    });
}

/**
 * What passing a course opens, the whole chain. With more than one way to open a course, each
 * course named in any of them opens it: the student passes the mandatory ones anyway, and the
 * criterion `unlocks` counts the same. Each course enters once, so a cycle ends.
 */
export function opensOf(code: string, locked: readonly Locked[]): Opens {
  const chain = new Set([code]);
  for (let before = 0; before < chain.size;) {
    before = chain.size;
    for (const { code: next, ways } of locked) {
      if (ways.some((way) => way.some((c) => chain.has(c)))) chain.add(next);
    }
  }
  const now = locked.filter(({ ways }) =>
    ways.some((way) => way.every((c) => c === code)),
  );
  const direct = new Set(now.map((course) => course.code));
  return {
    now: [...direct],
    later: locked
      .map((course) => course.code)
      .filter((c) => c !== code && chain.has(c) && !direct.has(c)),
  };
}
