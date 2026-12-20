import type { Candidate } from "../engine/generate";
import type { Section } from "../engine/section";
import { describeTimes } from "../text/format";

/** What is left after the answers so far. */
export interface Left {
  readonly left: number;
  /** How many of them have each Section, by `sectionKey`. */
  readonly sections: Readonly<Record<string, number>>;
}

export interface QuestionOption {
  /** The Sections at that time; none means going without the Course. */
  readonly sections: readonly Section[];
  /** How many Schedules stay if the Student picks it. */
  readonly left: number;
}

export interface Question {
  readonly course: string;
  readonly options: readonly QuestionOption[];
}

export function sectionKey({ course, id }: Section): string {
  return `${course}-${id}`;
}

/** Sections that meet at the same times are the same answer. */
export function optionsOf(
  { sections }: Candidate,
  counts: Left,
): QuestionOption[] {
  const byTimes = new Map<string, { sections: Section[]; left: number }>();
  let without = counts.left;
  for (const section of sections) {
    const left = counts.sections[sectionKey(section)] ?? 0;
    if (left === 0) continue;
    without -= left;
    const times = describeTimes(section);
    const option = byTimes.get(times) ?? { sections: [], left: 0 };
    option.sections.push(section);
    option.left += left;
    byTimes.set(times, option);
  }
  const options = [...byTimes.values()];
  if (without > 0) options.push({ sections: [], left: without });
  return options.sort((a, b) => b.left - a.left);
}

/**
 * The question that leaves the fewest Schedules on average, like a good game of twenty
 * questions: with options of sizes a, b, c out of n, the average left is (a² + b² + c²) / n.
 * Null when every Schedule left has the same times.
 */
export function nextQuestion(
  candidates: readonly Candidate[],
  counts: Left,
): Question | null {
  let best: Question | null = null;
  let fewest = Infinity;
  for (const candidate of candidates) {
    const options = optionsOf(candidate, counts);
    if (options.length < 2) continue;
    const average = options.reduce((sum, { left }) => sum + left * left, 0);
    if (average < fewest) {
      fewest = average;
      best = { course: candidate.code, options };
    }
  }
  return best;
}
