import { withinCredits } from "../engine/constraints";
import { type Candidate, generateSchedules } from "../engine/generate";
import { type Section, isFull } from "../engine/section";
import {
  EMPTY_WEEK,
  type WeekMask,
  blocksIn,
  clashes,
  intersect,
  subtract,
  unite,
} from "../engine/week-mask";
import { type Asked, MOST, fits, fulfilledBy, waysTo } from "./way-out";

/** The Section the Student pinned in each Course, by the code of the Course. */
type Pinned = Readonly<Record<string, string>>;

/** The hours the Student cannot be in class, and all there was to choose from before them. */
export interface Blocked {
  readonly week: WeekMask;
  /** Every Section, the full ones too: `inSearch` tells which ones the search tries. */
  readonly candidates: readonly Candidate[];
  readonly pinned: Pinned;
}

/** Hours that, once free, let Schedules appear: never more of them than needed. */
export interface Release {
  readonly week: WeekMask;
  /** At least one: hours are only here when a Schedule was seen. */
  readonly found: number;
  /** False when the time ended before the count did: there are at least `found`. */
  readonly complete: boolean;
}

/** A required Course whose Sections all have a class in the marked hours. */
export interface LostCourse {
  readonly course: string;
  /** The hours of each way to have it back, the fewest first. */
  readonly weeks: readonly WeekMask[];
}

/** What the marked hours have to do with a search that found nothing. */
export interface Freeing {
  /** The ones with fewer hours first. Empty when freeing hours is not enough. */
  readonly releases: readonly Release[];
  /** False when the time ended first: there may be other `releases`. */
  readonly searched: boolean;
  /** There are other options, with as many hours or more, left out of `releases`. */
  readonly more: boolean;
  readonly lost: readonly LostCourse[];
}

const isPinned = ({ course, id }: Section, pinned: Pinned) =>
  pinned[course] === id;

/**
 * The candidates without the Sections that have a class in these hours. A pinned Section stays:
 * the Student chose it by hand. A Course with nothing left stays too, with no Section, so the
 * search knows it was asked for.
 */
export function withoutBlocked(
  candidates: readonly Candidate[],
  blocked: WeekMask,
  pinned: Pinned,
): readonly Candidate[] {
  if (blocksIn(blocked) === 0) return candidates;
  return candidates.map((candidate) => ({
    ...candidate,
    sections: candidate.sections.filter(
      (section) => isPinned(section, pinned) || !clashes(section.week, blocked),
    ),
  }));
}

/**
 * Only the Sections with a seat. When all of them are full they stay: a seat may still open, and
 * the screen says it. A pinned one came alone, so it stays too.
 */
function withSeat(sections: readonly Section[]): readonly Section[] {
  const free = sections.filter((section) => !isFull(section));
  return free.length > 0 ? free : sections;
}

/**
 * What the search tries with these hours marked. The hours come before the seats: with the free
 * Sections gone, a full one may be what is left of the Course.
 */
export function inSearch(
  candidates: readonly Candidate[],
  blocked: WeekMask,
  pinned: Pinned,
): Candidate[] {
  return withoutBlocked(candidates, blocked, pinned).map((candidate) => ({
    ...candidate,
    sections: withSeat(candidate.sections),
  }));
}

/** The marked hours in which these Sections have a class. */
export function conflictOf(
  picks: readonly Pick<Section, "week">[],
  blocked: WeekMask,
): WeekMask {
  return picks.reduce(
    (hours, { week }) => unite(hours, intersect(week, blocked)),
    EMPTY_WEEK,
  );
}

const inside = (small: WeekMask, big: WeekMask) =>
  blocksIn(subtract(small, big)) === 0;
const byFewest = (a: WeekMask, b: WeekMask) => blocksIn(a) - blocksIn(b);

/** The ones that hold none of the others, the fewest hours first. */
function smallestOf(weeks: readonly WeekMask[]): WeekMask[] {
  const least: WeekMask[] = [];
  for (const week of [...weeks].sort(byFewest)) {
    if (!least.some((other) => inside(other, week))) least.push(week);
  }
  return least;
}

/** The same, but for the pinned Sections: they stay in, and no hour has to be freed for them. */
const hoursOf = (
  picks: readonly Section[],
  blocked: WeekMask,
  pinned: Pinned,
): WeekMask =>
  conflictOf(
    picks.filter((pick) => !isPinned(pick, pinned)),
    blocked,
  );

/**
 * The marked hours to free for any of these Schedules, found without the marks, to fit: the
 * smallest sets, the fewest hours first. For when Schedules are left, but none with the answers
 * of the guided path.
 */
export function hoursToFree(
  schedules: readonly (readonly Section[])[],
  blocked: WeekMask,
  pinned: Pinned,
): WeekMask[] {
  const weeks = schedules.map((picks) => hoursOf(picks, blocked, pinned));
  return smallestOf(weeks.filter((week) => blocksIn(week) > 0)).slice(0, MOST);
}

/**
 * The smallest sets of hours that let the required Courses in together, the fewest hours first, up
 * to one more than the options to give. It goes by the number of hours: what needs more of them
 * waits for the next round, so that a long list does not mean trying every Schedule.
 */
function hoursFor(
  candidates: readonly Candidate[],
  asked: Asked,
  marked: (picks: readonly Section[]) => WeekMask,
  stillFits: (picks: readonly Section[], week: WeekMask) => boolean,
  outOfTime: () => boolean,
): { sets: WeekMask[]; seen: boolean } {
  const { required } = asked;
  const counts = new Map(
    candidates.map((c) => [
      c.code,
      fulfilledBy(c).filter((code) => required.includes(code)),
    ]),
  );
  // Optional courses can be needed to reach the minimum, even for the first proven schedule.
  const needed = candidates.some((c) => c.credits < asked.credits.min)
    ? candidates
    : candidates.filter(({ code }) => counts.get(code)!.length > 0);
  const rules = { ...asked, keep: 1 };
  const possible = fits(needed, rules, outOfTime);
  if (!possible) return { sets: [], seen: possible === false };

  /**
   * The hours each Course takes at the very least. Classes never share an hour, so they add up;
   * the ones of part of the Term may, and count as none.
   */
  const floor = new Map(
    required.map((course) => {
      const costs = waysTo(course, needed).flatMap(({ code, sections }) =>
        sections.map((section) =>
          section.period
            ? 0
            : blocksIn(marked([section])) / counts.get(code)!.length,
        ),
      );
      return [course, Math.min(...costs)] as const;
    }),
  );
  const sets: WeekMask[] = [];
  const covered = (hours: WeekMask) =>
    sets.some((other) => inside(other, hours));
  let limit = [...floor.values()].reduce((sum, hours) => sum + hours, 0);
  while (limit < Infinity && sets.length <= MOST) {
    let next = Infinity;
    const worth = (picks: readonly Section[]) => {
      if (sets.length > MOST) return false;
      const hours = marked(picks);
      // Freeing even more hours cannot bring a displaced full section back.
      if (!stillFits(picks, hours)) return false;
      if (covered(hours)) return false;
      const done = new Set(picks.flatMap((pick) => counts.get(pick.course)!));
      let least = blocksIn(hours);
      for (const [course, more] of floor) if (!done.has(course)) least += more;
      if (least <= limit) return true;
      next = Math.min(next, least);
      return false;
    };
    const { complete } = generateSchedules(
      needed,
      { ...rules, worth },
      (picks) => {
        // Skipping an optional course does not call worth again.
        const hours = marked(picks);
        if (!covered(hours)) sets.push(hours);
        return null;
      },
      outOfTime,
    );
    if (!complete) return { sets, seen: false };
    limit = next;
  }
  return { sets, seen: true };
}

/** Looks at the clock for one count: past them, "at least" is enough of an answer. */
const LOOKS = 64;

/**
 * For a search that saw everything and found nothing because of the marked hours: which of them
 * to free, and the required Courses they left without a Section (ADR 0069). Each option is
 * counted with the other marks still on.
 */
export function freeingOf(
  { week: blocked, candidates, pinned }: Blocked,
  asked: Asked,
  grouped: (candidates: readonly Candidate[]) => Candidate[],
  outOfTime: () => boolean = () => false,
): Freeing {
  const { required, credits } = asked;
  const left = inSearch(candidates, blocked, pinned);
  const marked = (picks: readonly Section[]) => hoursOf(picks, blocked, pinned);
  // A full section remains eligible only while every free alternative is blocked.
  const free = new Map(
    candidates.map(({ code, sections }) => [
      code,
      sections
        .filter((section) => !isFull(section))
        .map((section) => marked([section])),
    ]),
  );
  const stillFits = (picks: readonly Section[], week: WeekMask) =>
    picks.every(
      (pick) =>
        !isFull(pick) ||
        free.get(pick.course)!.every((other) => !inside(other, week)),
    );
  /** With nothing required, one Section alone is already a Schedule. */
  const alone = () =>
    smallestOf(
      candidates
        .filter((c) => withinCredits(c.credits, credits))
        .flatMap(({ sections }) => sections.map((one) => marked([one]))),
    );
  const { sets, seen } =
    required.length > 0 || candidates.some((c) => c.credits < credits.min)
      ? hoursFor(candidates, asked, marked, stillFits, outOfTime)
      : { sets: alone(), seen: true };

  const releases = sets.slice(0, MOST).flatMap((week): Release[] => {
    // The hours came from a Schedule: without time to count, that one is what is known.
    if (outOfTime()) return [{ week, found: 1, complete: false }];
    let looks = 0;
    const { found, complete } = generateSchedules(
      grouped(inSearch(candidates, subtract(blocked, week), pinned)),
      { ...asked, keep: 1 },
      () => null,
      () => (looks += 1) > LOOKS || outOfTime(),
    );
    if (complete && found === 0) return [];
    return [{ week, found: Math.max(1, found), complete }];
  });

  const lost = required.flatMap((course): LostCourse[] => {
    if (waysTo(course, left).length > 0) return [];
    const sections = waysTo(course, candidates).flatMap((c) => c.sections);
    if (sections.length === 0) return [];
    const weeks = smallestOf(sections.map((section) => marked([section])));
    return [{ course, weeks: weeks.slice(0, MOST) }];
  });

  return {
    releases: releases.sort(
      (a, b) => byFewest(a.week, b.week) || b.found - a.found,
    ),
    searched: seen,
    more: sets.length > MOST,
    lost,
  };
}
