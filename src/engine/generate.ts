import { Best } from "./best";
import {
  type CreditRange,
  type TravelMinutes,
  compatible,
  withinCredits,
} from "./constraints";
import { type Section, waysOf } from "./section";

/** Something the Student can take: a wanted Course, or an accepted Alternative to one. */
export interface Candidate {
  readonly code: string;
  readonly credits: number;
  readonly sections: readonly Section[];
  /** The wanted Courses it counts as (ADR 0031); its own code when absent. */
  readonly fulfils?: readonly string[];
}

export interface Rules {
  readonly credits: CreditRange;
  readonly travelMinutes: TravelMinutes;
  /** Courses that every Schedule must fulfil, by themselves or by an Alternative. */
  readonly required: readonly string[];
  /** How many Schedules to return, the best ones first. */
  readonly keep: number;
  /** Whether to go on from these Sections; always, when absent. Read the list, never store it. */
  readonly worth?: (picks: readonly Section[]) => boolean;
}

export interface Schedule {
  readonly picks: readonly Section[];
  readonly score: number;
}

export interface Generated {
  readonly schedules: readonly Schedule[];
  /** How many possible Schedules exist, kept or not. */
  readonly found: number;
  /** False when the time ended first: then `found` is only what was seen. */
  readonly complete: boolean;
}

/** Steps of the search between two looks at the clock. */
const STEPS = 2048;

/** The bits JavaScript's bitwise operators keep positive. */
const MOST_BITS = 31;

/**
 * One bit per Course that needs watching: the required ones, and the ones that two candidates
 * count as. Any other is tried only once, so it can be neither missed nor fulfilled twice.
 */
function bitsOf(
  candidates: readonly Candidate[],
  required: readonly string[],
): Map<string, number> {
  const seen = new Set<string>();
  const watched = new Set(required);
  for (const code of candidates.flatMap((c) => c.fulfils ?? [c.code])) {
    if (seen.has(code)) watched.add(code);
    seen.add(code);
  }
  if (watched.size > MOST_BITS) {
    throw new RangeError(`At most ${MOST_BITS} required courses at once`);
  }
  return new Map([...watched].map((code, i) => [code, 1 << i]));
}

/**
 * Tries the candidates one by one: take one of its Sections, or leave it out. No Course is
 * ever fulfilled twice, so a Course and its Alternative never meet. A branch stops at the
 * first Hard constraint it breaks, so nothing below it is ever built (ADR 0004).
 * `score` receives a list the search keeps changing: read it, never store it. With null, the
 * Schedule is counted and not kept.
 */
export function generateSchedules(
  candidates: readonly Candidate[],
  { credits: range, travelMinutes, required, keep, worth }: Rules,
  score: (picks: readonly Section[]) => number | null,
  outOfTime: () => boolean = () => false,
): Generated {
  const best = new Best<Schedule>(keep);
  if (new Set(candidates.map(({ code }) => code)).size < candidates.length) {
    throw new RangeError("Each course must appear only once");
  }
  const bits = bitsOf(candidates, required);
  const maskOf = (codes: readonly string[]) =>
    codes.reduce((mask, code) => mask | (bits.get(code) ?? 0), 0);
  const needed = maskOf(required);
  const masks = candidates.map((c) => maskOf(c.fulfils ?? [c.code]));
  /** What the candidates from each one onwards can still fulfil. */
  const ahead = masks.reduceRight((all, mask) => [all[0] | mask, ...all], [0]);

  /** Credits still reachable from each course onwards. */
  const reachable = candidates.reduceRight(
    (sums, { credits }) => [sums[0] + credits, ...sums],
    [0],
  );
  const picks: Section[] = [];
  let found = 0;
  let steps = 0;
  let complete = true;

  function visit(index: number, credits: number, covered: number): void {
    steps += 1;
    if (steps % STEPS === 0 && complete) complete = !outOfTime();
    if (!complete) return;
    if (credits > range.max || credits + reachable[index] < range.min) return;
    if ((needed & ~(covered | ahead[index])) !== 0) return;
    if (index === candidates.length) {
      if (picks.length === 0 || !withinCredits(credits, range)) return;
      found += waysOf(picks);
      const value = score(picks);
      if (value !== null && best.admits(value)) {
        best.add({ picks: [...picks], score: value });
      }
      return;
    }
    const course = candidates[index];
    const twice = (covered & masks[index]) !== 0;
    for (const section of twice ? [] : course.sections) {
      if (!picks.every((p) => compatible(p, section, travelMinutes))) continue;
      picks.push(section);
      if (!worth || worth(picks)) {
        visit(index + 1, credits + course.credits, covered | masks[index]);
      }
      picks.pop();
    }
    visit(index + 1, credits, covered);
  }

  visit(0, 0, 0);
  return { schedules: best.sorted(), found, complete };
}
