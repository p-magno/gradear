import { inCampuses, travelMinutes } from "../../adapters/unb/campus";
import type { OfferedCourse, Offering } from "../../adapters/unb/offering";
import type { Reviews } from "../../adapters/unb/reviews";
import { NO_CONTEXT } from "../../criteria/criteria";
import {
  type PlannedSchedule,
  type PlanRequest,
  plan,
} from "../../planner/plan";
import { relevantWeights, weightsFromTiers } from "../../scoring/weights";
import { NO_CHOICES } from "../planner/choices";

const MAX_COURSES = 5;
const MAX_TRIES = 30;
const BUDGET_MS = 300;

/** The department with most courses: the week of a student is mostly in one. */
function commonestPrefix(courses: readonly OfferedCourse[]): string {
  const counts = new Map<string, number>();
  for (const { code } of courses) {
    const prefix = code.replace(/\d+$/, "");
    counts.set(prefix, (counts.get(prefix) ?? 0) + 1);
  }
  return [...counts].sort((a, b) => b[1] - a[1])[0]?.[0] ?? "";
}

/** The same list starting `by` places later, the ones skipped going to the end. */
const rotated = <T>(items: readonly T[], by: number): T[] => [
  ...items.slice(by),
  ...items.slice(0, by),
];

/** More than this, and the example would be chosen by the comments and not by the week. */
const TOLD = 2;

/**
 * The courses of the main department with most told about who teaches them, at a campus that is
 * known: the tour shows a deck, and there an example is worth more with what students say.
 */
export function mostTold(
  offering: Offering,
  accepted: readonly string[],
  { opinions }: Pick<Reviews, "opinions">,
): string[] {
  const here = offering.courses
    .map((course) => ({
      ...course,
      sections: course.sections.filter(({ campus }) =>
        accepted.includes(campus),
      ),
    }))
    .filter(({ sections }) => sections.length > 0);
  const prefix = commonestPrefix(here);
  return here
    .filter(({ code }) => code.startsWith(prefix))
    .map(({ code, sections }) => ({
      code,
      told: Math.max(
        ...sections.flatMap(({ professors }) =>
          professors.map((name) => opinions(code, name).length),
        ),
        0,
      ),
    }))
    .filter(({ told }) => told > 0)
    .sort((a, b) => b.told - a.told || a.code.localeCompare(b.code))
    .slice(0, TOLD)
    .map(({ code }) => code);
}

/**
 * A Schedule that really exists in the offering, to show before the student asks for anything:
 * the courses of `first` before, then others of the main department, as many as fit. The
 * others are tried starting from each of them in turn and the week with the best score is the one shown.
 */
export function exampleWeek(
  offering: Offering,
  accepted: readonly string[],
  first: readonly string[],
  maxCredits: number,
): PlannedSchedule | null {
  const available = offering.courses
    .map((course) => ({
      ...course,
      sections: inCampuses(course.sections, accepted),
    }))
    .filter(({ sections }) => sections.length > 0);
  const prefix = commonestPrefix(available);
  const pending = first.flatMap(
    (wanted) => available.find(({ code }) => code === wanted) ?? [],
  );
  const others = available
    .filter(({ code }) => !first.includes(code) && code.startsWith(prefix))
    .slice(0, MAX_TRIES);
  const deadline = Date.now() + BUDGET_MS;
  const outOfTime = () => Date.now() > deadline;
  const context = NO_CONTEXT;
  const requestFor = (candidates: readonly OfferedCourse[]): PlanRequest => ({
    candidates,
    credits: { min: 1, max: maxCredits },
    required: candidates.map(({ code }) => code),
    keep: 1,
    weights: relevantWeights(weightsFromTiers(NO_CHOICES.tiers), context),
    context,
  });
  let best: PlannedSchedule | null = null;
  for (let variant = 0; variant < Math.max(1, others.length); variant++) {
    if (outOfTime()) break;
    let chosen: OfferedCourse[] = [];
    let week: PlannedSchedule | null = null;
    for (const course of [...pending, ...rotated(others, variant)]) {
      if (chosen.length === MAX_COURSES || outOfTime()) break;
      const found = plan(
        requestFor([...chosen, course]),
        travelMinutes,
        outOfTime,
      );
      if (found.schedules.length > 0) {
        chosen = [...chosen, course];
        week = found.schedules[0];
      }
    }
    if (best && outOfTime()) break;
    if (week && (!best || week.score > best.score)) best = week;
  }
  return best;
}
