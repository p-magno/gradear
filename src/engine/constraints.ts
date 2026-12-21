import { minutes } from "./clock";
import { type Meeting, type Section, meetOnWeekdays } from "./section";
import { clashes } from "./week-mask";

/** Minutes needed to go from one Campus to another; the university's adapter knows them. */
export type TravelMinutes = (from: string, to: string) => number;

export interface CreditRange {
  readonly min: number;
  readonly max: number;
}

export interface Requirement {
  readonly code: string;
  /** Alternatives: every Course of at least one of them must be passed. */
  readonly prerequisites: readonly (readonly string[])[];
}

/**
 * Whether two Sections fit in one Schedule: no time clash and no Campus travel conflict.
 * Checking every pair of a Schedule is enough. If a third class sits between two classes that
 * are too close, it is on another Campus than one of them, and even closer to it.
 */
export function compatible(
  a: Section,
  b: Section,
  travelMinutes: TravelMinutes,
): boolean {
  if (!conflict(a, b, travelMinutes)) return true;
  // The dates are read only now, once the mask or the trip rule has found a conflict.
  return (
    (a.period !== undefined || b.period !== undefined) &&
    !meetOnWeekdays(a.period, b.period, conflictDays(a, b, travelMinutes))
  );
}

function tooClose(first: Meeting, second: Meeting, needed: number): boolean {
  return minutes(second.starts) - minutes(first.ends) < needed;
}

function inConflict(
  x: Meeting,
  y: Meeting,
  a: Section,
  b: Section,
  travelMinutes: TravelMinutes,
): boolean {
  return x.starts < y.starts
    ? tooClose(x, y, travelMinutes(a.campus, b.campus))
    : tooClose(y, x, travelMinutes(b.campus, a.campus));
}

/** The time and travel conflict, as if both Sections ran the whole term. */
function conflict(
  a: Section,
  b: Section,
  travelMinutes: TravelMinutes,
): boolean {
  if (clashes(a.week, b.week)) return true;
  return a.meetings.some((x) =>
    b.meetings.some(
      (y) => x.day === y.day && inConflict(x, y, a, b, travelMinutes),
    ),
  );
}

/** The weekdays (bit 0 is Monday) on which the two Sections conflict. */
function conflictDays(
  a: Section,
  b: Section,
  travelMinutes: TravelMinutes,
): number {
  let days = 0;
  a.week.forEach((taken, day) => {
    if ((taken & b.week[day]) !== 0) days |= 1 << day;
  });
  for (const x of a.meetings) {
    for (const y of b.meetings) {
      if (x.day === y.day && inConflict(x, y, a, b, travelMinutes)) {
        days |= 1 << x.day;
      }
    }
  }
  return days;
}

export function canTake(
  { code, prerequisites }: Requirement,
  passed: ReadonlySet<string>,
): boolean {
  if (passed.has(code)) return false;
  return (
    prerequisites.length === 0 ||
    prerequisites.some((all) => all.every((course) => passed.has(course)))
  );
}

export function withinCredits(
  credits: number,
  { min, max }: CreditRange,
): boolean {
  return credits >= min && credits <= max;
}
