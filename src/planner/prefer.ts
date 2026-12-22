import type { Candidate } from "../engine/generate";
import type { Section } from "../engine/section";
import type { Context } from "../criteria/criteria";
import { sectionKey } from "../guide/next-question";

/** By Course, the lowest rating, in percent, a Professor needs for the Section to come first. */
export type Preference = Readonly<Record<string, number>>;

export const PREFERENCE_STEPS = [60, 70, 80, 90] as const;

type Ratings = Context["ratings"];

/** Whether one of the Professors of the Section is rated at least `min`, as the screen rounds it. */
export function meets(
  section: Section,
  ratings: Ratings,
  min: number,
): boolean {
  return section.professors.some((professor) => {
    const rating = ratings.get(professor);
    return rating !== undefined && Math.round(rating.value * 100) >= min;
  });
}

/**
 * The Sections the student asked to see first. It only orders the Schedules: none leaves the
 * search, as most Professors have no rating (ADR 0002).
 */
export function preferredSections(
  candidates: readonly Candidate[],
  ratings: Ratings,
  preference: Preference,
): string[] {
  return candidates.flatMap(({ code, fulfils, sections }) => {
    // An Alternative follows the choice made for the Course it stands in for.
    const min = [code, ...(fulfils ?? [])]
      .map((course) => preference[course])
      .find((value) => value !== undefined);
    return min === undefined
      ? []
      : sections.filter((s) => meets(s, ratings, min)).map(sectionKey);
  });
}
