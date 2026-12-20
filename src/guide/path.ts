import type { Candidate } from "../engine/generate";
import type { Section } from "../engine/section";
import { listOf, spansOf } from "../text/format";
import { type Left, type Question, optionsOf } from "./next-question";

/** An answer of the third question: the Course and the Sections it keeps ("none" is empty). */
export interface Step {
  readonly course: string;
  readonly ids: readonly string[];
}

/** The Candidates after the answers: a Course answered "without" leaves the search. */
export function restrict(
  candidates: readonly Candidate[],
  trail: readonly Step[],
): Candidate[] {
  const kept = new Map(trail.map(({ course, ids }) => [course, new Set(ids)]));
  // A time picked means going: the other ways to fulfil what it fulfils leave the search.
  const taken = new Set(
    trail
      .filter(({ ids }) => ids.length > 0)
      .flatMap(({ course }) => {
        const picked = candidates.find(({ code }) => code === course);
        return picked ? (picked.fulfils ?? [picked.code]) : [];
      }),
  );
  const chosen = new Set(
    trail.filter(({ ids }) => ids.length > 0).map(({ course }) => course),
  );
  return candidates.flatMap((candidate) => {
    const ids = kept.get(candidate.code);
    const overlaps = (candidate.fulfils ?? [candidate.code]).some((code) =>
      taken.has(code),
    );
    if (overlaps && !chosen.has(candidate.code)) return [];
    if (!ids) return [candidate];
    if (ids.size === 0) return [];
    return [
      {
        ...candidate,
        sections: candidate.sections.filter((s) => ids.has(s.id)),
      },
    ];
  });
}

const DAYS = ["seg", "ter", "qua", "qui", "sex", "sáb"];

/** "14:00" is "14h" and "14:55" is "14h55". */
export function hourLabel(clock: string): string {
  const [hours, minutes] = clock.split(":");
  return `${Number(hours)}h${minutes === "00" ? "" : minutes}`;
}

/** "ter e qui 14h": the days and the hour the Section starts, as a person says it. */
export function timeLabel(sections: readonly Section[]): string {
  const byHour = new Map<string, string[]>();
  for (const { day, starts } of spansOf(sections[0].meetings)) {
    byHour.set(starts, [...(byHour.get(starts) ?? []), DAYS[day]]);
  }
  return [...byHour]
    .map(([starts, days]) => `${listOf(days)} ${hourLabel(starts)}`)
    .join(", ");
}

/** One button of the third question. */
export interface Choice {
  /** Empty for "without the Course". */
  readonly letter: string;
  readonly sections: readonly Section[];
  readonly left: number;
  /** Several options joined, when there are more than four. */
  readonly others?: number;
  readonly without?: boolean;
}

const SHOWN = 4;

/**
 * Up to four options with a letter, drawn on the week; the rest as "other times" outside it,
 * and "without" apart.
 */
export function choicesOf({ options }: Question): Choice[] {
  const timed = options.filter(({ sections }) => sections.length > 0);
  const without = options.find(({ sections }) => sections.length === 0);
  const shown: Choice[] = timed
    .slice(0, SHOWN)
    .map((option, i) => ({ ...option, letter: "ABCD"[i] }));
  const rest = timed.slice(SHOWN);
  if (rest.length > 0) {
    shown.push({
      letter: "",
      sections: rest.flatMap(({ sections }) => sections),
      left: rest.reduce((sum, { left }) => sum + left, 0),
      others: rest.length,
    });
  }
  return without
    ? [
        ...shown,
        { letter: "", sections: [], left: without.left, without: true },
      ]
    : shown;
}

/**
 * Picking a time for a Course means going: from then on it is required in the search. An
 * alternative is required as what it counts for, since that is what the search checks.
 */
export function requiredAfter(
  required: readonly string[],
  trail: readonly Step[],
  candidates: readonly Candidate[],
): string[] {
  const going = trail
    .filter(({ ids }) => ids.length > 0)
    .flatMap(({ course }) => {
      const fulfils = candidates.find(({ code }) => code === course)?.fulfils;
      return fulfils ?? [course];
    });
  return [...new Set([...required, ...going])];
}

/**
 * The other Courses while the question is about one: the ones already at one time are drawn
 * in grey; the ones still open only say which days may have a class.
 */
export function splitCourses(
  candidates: readonly Candidate[],
  counts: Left,
  course: string,
): { fixed: Section[]; open: Section[] } {
  const fixed: Section[] = [];
  const open: Section[] = [];
  for (const candidate of candidates) {
    if (candidate.code === course) continue;
    const options = optionsOf(candidate, counts);
    if (options.length === 1 && options[0].sections.length > 0) {
      fixed.push(options[0].sections[0]);
    } else {
      open.push(...options.flatMap(({ sections }) => sections));
    }
  }
  return { fixed, open };
}

const minutes = (clock: string) => {
  const [h, m] = clock.split(":").map(Number);
  return h * 60 + m;
};

const EVENING = 18 * 60;
const LATE = 22 * 60 + 30;

/** The week is drawn from 8h to 18h, and to 22h30 only when there is an evening class. */
export function weekEnd(sections: readonly Section[]): number {
  let end = EVENING;
  for (const { meetings } of sections) {
    for (const { starts, ends } of meetings) {
      if (minutes(starts) >= EVENING) return LATE;
      end = Math.max(end, Math.ceil(minutes(ends) / 60) * 60);
    }
  }
  return end;
}
