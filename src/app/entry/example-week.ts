import { inCampuses, travelMinutes } from "../../adapters/unb/campus";
import type { OfferedCourse, Offering } from "../../adapters/unb/offering";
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

/**
 * A Schedule that really exists in the offering, to show before the student asks for anything:
 * the courses still to take first, then others of the main department, as many as fit. The
 * others are tried starting from each of them in turn and the week with the best score is the one shown.
 */
export function exampleWeek(
  offering: Offering,
  accepted: readonly string[],
  first: readonly string[],
): PlannedSchedule | null {
  const available = offering.courses
    .map((course) => ({
      ...course,
      sections: inCampuses(course.sections, accepted),
    }))
    .filter(({ sections }) => sections.length > 0);
  const prefix = commonestPrefix(available);
  const pending = available.filter(({ code }) => first.includes(code));
  const others = available
    .filter(({ code }) => !first.includes(code) && code.startsWith(prefix))
    .slice(0, MAX_TRIES);
  const deadline = Date.now() + BUDGET_MS;
  const outOfTime = () => Date.now() > deadline;
  const context = NO_CONTEXT;
  const requestFor = (candidates: readonly OfferedCourse[]): PlanRequest => ({
    candidates,
    credits: { min: 1, max: 32 },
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
