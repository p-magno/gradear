import type {
  Alternatives,
  Catalog,
  CatalogCourse,
} from "../adapters/unb/catalog";
import { KNOWN_CAMPUSES, inCampuses } from "../adapters/unb/campus";
import type { Offering } from "../adapters/unb/offering";

/** What the equivalences are read from: the catalogue and what is offered this term. */
export interface World {
  readonly catalog: Catalog;
  readonly offering: Offering;
}

export interface AlternativeCourse {
  readonly code: string;
  readonly name: string;
  readonly unit: string | null;
  /** How many sections it has this term, in every campus. */
  readonly sections: number;
  /** Sections by campus, in the order the campuses are listed, "unknown" last. */
  readonly campuses: readonly {
    readonly campus: string;
    readonly sections: number;
  }[];
  /** As published; null is unknown. */
  readonly prerequisites: Alternatives;
  /** What the transcript does not meet, in the closest alternative; null without a transcript. */
  readonly missing: readonly string[] | null;
}

export type AlternativeState =
  /** Counted as fulfilled but not taken: an equivalent never counts from it (ADR 0031). */
  | "counted-not-taken"
  /** Can be accepted. */
  | "can-accept"
  | "no-sections"
  | "missing-prerequisites"
  /** Two courses that count together: shown, not accepted. */
  | "together"
  /** Published as unknown: acceptable only after the student confirms them on SIGAA. */
  | "unknown-prerequisites"
  /** Can be accepted, but the sections do not say the campus. */
  | "unknown-campus";

export interface Alternative {
  /** The codes sorted and joined by "+": what the address keeps when it is accepted. */
  readonly key: string;
  readonly courses: readonly AlternativeCourse[];
  /** The wanted courses it counts as: the asked one first. One may count for two. */
  readonly countsFor: readonly string[];
  readonly state: AlternativeState;
  readonly canAccept: boolean;
  /** The student may accept it, but only after confirming the prerequisites on SIGAA. */
  readonly needsConfirmation: boolean;
  /** Every course of it was taken already. */
  readonly passed: boolean;
}

export interface AlternativesContext extends World {
  /** The courses the student wants, which the alternatives may count for. */
  readonly wanted: readonly string[];
  /** Codes the transcript counts as taken, fulfilled ones included; null when none was read. */
  readonly completed?: ReadonlySet<string> | null;
  /** The ones passed directly: the only ones the catalogue counts from, never two steps. */
  readonly direct?: ReadonlySet<string> | null;
}

/** What counts as had: the transcript, and what the catalogue adds to what was passed directly. */
export function haveOf({
  completed = null,
  direct,
  catalog,
}: AlternativesContext): Set<string> | null {
  if (!completed) return null;
  return new Set([
    ...completed,
    ...passedWithEquivalents(direct ?? completed, catalog),
  ]);
}

const byCode = (a: string, b: string) => a.localeCompare(b);

export const keyOf = (codes: readonly string[]) =>
  [...codes].sort(byCode).join("+");

const sameAlternative = (list: Alternatives, key: string) =>
  list?.some((codes) => keyOf(codes) === key) ?? false;

/** The courses the student has, plus the ones an alternative passed counts for. One step. */
export function passedWithEquivalents(
  completed: ReadonlySet<string>,
  catalog: Catalog,
): Set<string> {
  const passed = new Set(completed);
  for (const { code, equivalents } of catalog.courses.values()) {
    if (equivalents?.some((codes) => codes.every((c) => completed.has(c)))) {
      passed.add(code);
    }
  }
  return passed;
}

function describe(
  code: string,
  { catalog, offering }: World,
  have: ReadonlySet<string> | null,
): AlternativeCourse {
  const known: CatalogCourse | undefined = catalog.courses.get(code);
  const sections =
    offering.courses.find((course) => course.code === code)?.sections ?? [];
  const counts = new Map<string, number>();
  for (const { campus } of sections) {
    counts.set(campus, (counts.get(campus) ?? 0) + 1);
  }
  const prerequisites = known?.prerequisites ?? null;
  return {
    code,
    name: known?.name ?? code,
    unit: known?.unit ?? null,
    sections: sections.length,
    campuses: [...KNOWN_CAMPUSES, "unknown"]
      .filter((campus) => counts.has(campus))
      .map((campus) => ({ campus, sections: counts.get(campus) ?? 0 })),
    prerequisites,
    missing:
      have === null || prerequisites === null
        ? null
        : missingOf(prerequisites, have),
  };
}

/** The codes of the alternative that is closest to being met; none when unknown or met. */
export function missingOf(
  prerequisites: Alternatives,
  have: ReadonlySet<string>,
): string[] {
  if (!prerequisites || prerequisites.length === 0) return [];
  const gaps = prerequisites.map((codes) => codes.filter((c) => !have.has(c)));
  return gaps.reduce(
    (best, gap) => (gap.length < best.length ? gap : best),
    gaps[0],
  );
}

function stateOf(courses: readonly AlternativeCourse[]): AlternativeState {
  if (courses.some(({ sections }) => sections === 0)) return "no-sections";
  if (courses.length > 1) return "together";
  if (courses.some(({ missing }) => missing && missing.length > 0)) {
    return "missing-prerequisites";
  }
  if (courses.some(({ prerequisites }) => prerequisites === null)) {
    return "unknown-prerequisites";
  }
  const unknown = courses.some(({ campuses }) =>
    campuses.some(({ campus }) => campus === "unknown"),
  );
  return unknown ? "unknown-campus" : "can-accept";
}

/**
 * The alternatives to a wanted course: what the catalogue says counts as it (ADR 0031), as
 * published, never reversed or chained. `known` is false when the catalogue does not say, which
 * is not the same as having none.
 */
export function alternativesFor(
  code: string,
  context: AlternativesContext,
): { known: boolean; alternatives: Alternative[] } {
  const equivalents = context.catalog.courses.get(code)?.equivalents ?? null;
  if (equivalents === null) return { known: false, alternatives: [] };
  const completed = context.completed ?? null;
  const have = haveOf(context);
  const alternatives = equivalents.map((codes): Alternative => {
    const key = keyOf(codes);
    const courses = [...codes]
      .sort(byCode)
      .map((each) => describe(each, context, have));
    const passed =
      completed !== null &&
      codes.every((c) => (context.direct ?? completed).has(c));
    const counted =
      !passed && completed !== null && codes.every((c) => completed.has(c));
    const state = counted ? "counted-not-taken" : stateOf(courses);
    return {
      key,
      courses,
      countsFor: [
        code,
        ...context.wanted.filter(
          (other) =>
            other !== code &&
            sameAlternative(
              context.catalog.courses.get(other)?.equivalents ?? null,
              key,
            ),
        ),
      ],
      state,
      canAccept: state === "can-accept" || state === "unknown-campus",
      needsConfirmation: state === "unknown-prerequisites",
      passed,
    };
  });
  return { known: true, alternatives };
}

/**
 * The alternatives that take the place of a course nobody offers this term: the ones with
 * sections or, when the student already took one, only that, since nothing is left to take. The
 * sections are the ones of the accepted campuses, like those of any other course; a course given
 * only somewhere else keeps all of them, to say where.
 */
export function offeredAlternatives(
  code: string,
  context: AlternativesContext,
  accepted: readonly string[],
): Alternative[] {
  const { alternatives } = alternativesFor(code, context);
  const taken = alternatives.filter(({ passed }) => passed);
  const shown =
    taken.length > 0
      ? taken
      : alternatives.filter(({ courses }) =>
          courses.every(({ sections }) => sections > 0),
        );
  return shown.map((alternative) => ({
    ...alternative,
    courses: alternative.courses.map((course) => {
      const campuses = inCampuses(course.campuses, accepted);
      if (campuses.length === 0) return course;
      const sections = campuses.reduce((sum, here) => sum + here.sections, 0);
      return { ...course, campuses, sections };
    }),
  }));
}
