import { Best } from "./best";
import {
  type CreditRange,
  type TravelMinutes,
  compatible,
  withinCredits,
} from "./constraints";
import type { Section } from "./section";

/** A Pending course and the Sections offered for it this Term. */
export interface Candidate {
  readonly code: string;
  readonly credits: number;
  readonly sections: readonly Section[];
}

export interface Rules {
  readonly credits: CreditRange;
  readonly travelMinutes: TravelMinutes;
  /** Courses that must be in every Schedule. */
  readonly required: readonly string[];
  /** How many Schedules to return, the best ones first. */
  readonly keep: number;
}

export interface Schedule {
  readonly picks: readonly Section[];
  readonly score: number;
}

export interface Generated {
  readonly schedules: readonly Schedule[];
  /** How many possible Schedules exist, kept or not. */
  readonly found: number;
}

/**
 * Tries the courses one by one: take one of its Sections, or leave it out. A branch stops at
 * the first Hard constraint it breaks, so nothing below it is ever built (ADR 0004).
 * `score` receives a list the search keeps changing: read it, never store it.
 */
export function generateSchedules(
  candidates: readonly Candidate[],
  { credits: range, travelMinutes, required, keep }: Rules,
  score: (picks: readonly Section[]) => number,
): Generated {
  const best = new Best<Schedule>(keep);
  const offered = new Set(candidates.map(({ code }) => code));
  if (offered.size < candidates.length) {
    throw new RangeError("Each course must appear only once");
  }
  if (!required.every((code) => offered.has(code))) {
    return { schedules: [], found: 0 };
  }

  /** Credits still reachable from each course onwards. */
  const reachable = candidates.reduceRight(
    (sums, { credits }) => [sums[0] + credits, ...sums],
    [0],
  );
  const picks: Section[] = [];
  let found = 0;

  function visit(index: number, credits: number): void {
    if (credits > range.max || credits + reachable[index] < range.min) return;
    if (index === candidates.length) {
      if (picks.length === 0 || !withinCredits(credits, range)) return;
      found += 1;
      const value = score(picks);
      if (best.admits(value)) best.add({ picks: [...picks], score: value });
      return;
    }
    const course = candidates[index];
    for (const section of course.sections) {
      if (!picks.every((p) => compatible(p, section, travelMinutes))) continue;
      picks.push(section);
      visit(index + 1, credits + course.credits);
      picks.pop();
    }
    if (!required.includes(course.code)) visit(index + 1, credits);
  }

  visit(0, 0);
  return { schedules: best.sorted(), found };
}
