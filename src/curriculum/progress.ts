import { inCampuses } from "../adapters/unb/campus";
import { type Coverage } from "../equivalents/units";
import type { Curriculum, CurriculumCourse } from "./read";

/** What the offering has of a Course: only its Sections matter here. */
export interface Offered {
  readonly code: string;
  readonly sections: readonly { readonly campus: string }[];
}

/** Passed itself, or through an equivalent of the Curriculum whose codes were all passed. */
export function isDone(
  course: CurriculumCourse,
  done: ReadonlySet<string>,
): boolean {
  return (
    done.has(course.code) ||
    course.equivalents.some((codes) => codes.every((code) => done.has(code)))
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
): Level[] {
  return byLevel(
    curriculum.courses.filter(
      (course) => course.mandatory && !isDone(course, done),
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

export function hoursOf(
  curriculum: Curriculum,
  done: ReadonlySet<string>,
): Hours {
  let mandatoryLeft = 0;
  let optionalDone = 0;
  for (const course of curriculum.courses) {
    const passed = isDone(course, done);
    if (course.mandatory && !passed) mandatoryLeft += course.hours;
    if (!course.mandatory && passed) optionalDone += course.hours;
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
