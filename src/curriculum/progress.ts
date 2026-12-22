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
  /** No Section, and none to wait for: a final project or an internship has a supervisor instead. */
  | "activity"
  /** No Section, and the unit that gives the course is not in the data yet. */
  | "not-loaded"
  /** No Section, and nobody told the unit: we do not know. */
  | "unknown";

export function offerOf(
  code: string,
  offered: ReadonlyMap<string, Offered>,
  campuses: readonly string[],
  coverage: Coverage = "loaded",
  activity = false,
): Offer {
  const sections = offered.get(code)?.sections ?? [];
  if (sections.length === 0) {
    if (activity) return "activity";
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

/**
 * Every course of the matrix that counts, with the codes that fulfilled it: none when it was
 * taken itself, or when the record does not say how it was passed. A taken course fulfils at most
 * one course of the matrix: its own when it is there, then the one the transcript says it
 * fulfilled, then one it is equivalent to, the mandatory ones first. So the hours are never
 * counted twice, and the screen names the same course the count used.
 */
export function fulfilmentsIn(
  curriculum: Curriculum,
  done: ReadonlySet<string>,
  direct: ReadonlySet<string> = done,
): Map<string, readonly string[]> {
  const counted = new Map<string, readonly string[]>();
  const used = new Set<string>();
  const alternativeOf = ({ equivalents }: CurriculumCourse) =>
    equivalents.find((codes) =>
      codes.every((code) => direct.has(code) && !used.has(code)),
    );
  const count = (course: CurriculumCourse, codes: readonly string[]) => {
    counted.set(course.code, codes);
    for (const code of codes) used.add(code);
  };
  for (const { code } of curriculum.courses) {
    if (done.has(code) && direct.has(code)) {
      counted.set(code, []);
      used.add(code);
    }
  }
  // The transcript already counted these: what fulfilled them is not free for another course.
  for (const course of curriculum.courses) {
    if (done.has(course.code) && !counted.has(course.code)) {
      count(course, alternativeOf(course) ?? []);
    }
  }
  for (const wantMandatory of [true, false]) {
    for (const course of curriculum.courses) {
      if (course.mandatory !== wantMandatory || counted.has(course.code)) {
        continue;
      }
      const codes = alternativeOf(course);
      if (codes) count(course, codes);
    }
  }
  return counted;
}

/** The courses of the matrix that count, by the same rule. */
export function fulfilledIn(
  curriculum: Curriculum,
  done: ReadonlySet<string>,
  direct: ReadonlySet<string> = done,
): Set<string> {
  return new Set(fulfilmentsIn(curriculum, done, direct).keys());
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
