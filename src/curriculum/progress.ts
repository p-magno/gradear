import { inCampuses } from "../adapters/unb/campus";
import { type Coverage } from "../equivalents/units";
import type { Curriculum, CurriculumCourse } from "./read";

/** What the offering has of a Course: only its Sections matter here. */
export interface Offered {
  readonly code: string;
  readonly sections: readonly { readonly campus: string }[];
}

/*
 * Everywhere below, `done` is what counts as passed and `direct` is what was actually taken. An
 * equivalent counts one step, from `direct` only (ADR 0031). Without it, everything done was taken.
 */

/** Passed itself, or through an equivalent of the Curriculum whose codes were all taken. */
export function isDone(
  course: CurriculumCourse,
  done: ReadonlySet<string>,
  direct: ReadonlySet<string> = done,
): boolean {
  return (
    done.has(course.code) ||
    course.equivalents.some((codes) => codes.every((code) => direct.has(code)))
  );
}

export interface Level {
  /** Null for the courses the Curriculum gives no fixed level. */
  readonly level: number | null;
  readonly courses: readonly CurriculumCourse[];
}

/** The courses grouped by suggested level, in order; the ones with no level come last. */
export function byLevel(courses: readonly CurriculumCourse[]): Level[] {
  const groups = new Map<number | null, CurriculumCourse[]>();
  for (const course of courses) {
    groups.set(course.suggestedTerm, [
      ...(groups.get(course.suggestedTerm) ?? []),
      course,
    ]);
  }
  return [...groups]
    .map(([level, list]) => ({ level, courses: list }))
    .sort((a, b) => (a.level ?? Infinity) - (b.level ?? Infinity));
}

/** The mandatory courses not done yet, by level. */
export function pendingByLevel(
  curriculum: Curriculum,
  done: ReadonlySet<string>,
  direct: ReadonlySet<string> = done,
): Level[] {
  const fulfilled = fulfilledIn(curriculum, done, direct);
  return byLevel(
    curriculum.courses.filter(
      (course) => course.mandatory && !fulfilled.has(course.code),
    ),
  );
}

export type Offer =
  /** At least one Section at an accepted campus. */
  | "open"
  /** Sections only at campuses the student turned away. */
  | "other-campus"
  | "none"
  /** No Section, and the unit that gives the course is not in the data yet. */
  | "not-loaded"
  /** No Section, and nobody told the unit: we do not know. */
  | "unknown";

export function offerOf(
  code: string,
  offered: ReadonlyMap<string, Offered>,
  campuses: readonly string[],
  coverage: Coverage = "loaded",
): Offer {
  const sections = offered.get(code)?.sections ?? [];
  if (sections.length === 0) {
    return coverage === "loaded" ? "none" : coverage;
  }
  return inCampuses(sections, campuses).length > 0 ? "open" : "other-campus";
}

export interface Hours {
  /** Hours of mandatory courses still to pass. */
  readonly mandatoryLeft: number;
  /** Hours of optional courses of the Curriculum already passed. */
  readonly optionalDone: number;
  /** Null when the data does not tell how many hours of optional courses the degree asks for. */
  readonly optionalLeft: number | null;
}

/** The codes of the alternative that fulfils the course when it was not passed itself; else null. */
export function equivalentUsed(
  course: CurriculumCourse,
  done: ReadonlySet<string>,
  direct: ReadonlySet<string> = done,
): readonly string[] | null {
  if (done.has(course.code)) return null;
  return (
    course.equivalents.find((codes) =>
      codes.every((code) => direct.has(code)),
    ) ?? null
  );
}

/**
 * A passed course fulfils at most one course of the matrix: its own when it is there, else one
 * it is equivalent to, the mandatory ones first. So the hours are never counted twice.
 */
export function fulfilledIn(
  curriculum: Curriculum,
  done: ReadonlySet<string>,
  direct: ReadonlySet<string> = done,
): Set<string> {
  const counted = new Set<string>();
  const used = new Set<string>();
  for (const { code } of curriculum.courses) {
    if (done.has(code)) {
      counted.add(code);
      used.add(code);
    }
  }
  for (const wantMandatory of [true, false]) {
    for (const course of curriculum.courses) {
      if (course.mandatory !== wantMandatory || counted.has(course.code)) {
        continue;
      }
      const codes = course.equivalents.find((list) =>
        list.every((code) => direct.has(code) && !used.has(code)),
      );
      if (codes) {
        counted.add(course.code);
        for (const code of codes) used.add(code);
      }
    }
  }
  return counted;
}

export function hoursOf(
  curriculum: Curriculum,
  done: ReadonlySet<string>,
  direct: ReadonlySet<string> = done,
): Hours {
  const counted = fulfilledIn(curriculum, done, direct);
  let mandatoryLeft = 0;
  let optionalDone = 0;
  for (const course of curriculum.courses) {
    if (course.mandatory && !counted.has(course.code)) {
      mandatoryLeft += course.hours;
    }
    if (!course.mandatory && counted.has(course.code)) {
      optionalDone += course.hours;
    }
  }
  return {
    mandatoryLeft,
    optionalDone,
    optionalLeft:
      curriculum.optionalHours === null
        ? null
        : Math.max(0, curriculum.optionalHours - optionalDone),
  };
}
