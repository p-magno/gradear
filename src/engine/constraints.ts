import type { Meeting, Section } from "./section";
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

function minutes(clock: string): number {
  const [hours, rest] = clock.split(":").map(Number);
  return hours * 60 + rest;
}

function gap(a: Meeting, b: Meeting): number {
  return a.starts < b.starts
    ? minutes(b.starts) - minutes(a.ends)
    : minutes(a.starts) - minutes(b.ends);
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
  if (clashes(a.week, b.week)) return false;
  const needed = travelMinutes(a.campus, b.campus);
  return a.meetings.every((x) =>
    b.meetings.every((y) => x.day !== y.day || gap(x, y) >= needed),
  );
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
