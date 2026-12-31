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
import { type Asked, MOST, fulfilledBy, waysTo } from "./way-out";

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

/** Adds these hours, unless fewer of them are already enough. */
function addLeast(least: WeekMask[], hours: WeekMask): void {
  const inside = (small: WeekMask, big: WeekMask) =>
    blocksIn(subtract(small, big)) === 0;
  if (least.some((other) => inside(other, hours))) return;
  const others = least.filter((other) => !inside(hours, other));
  least.splice(0, least.length, ...others, hours);
}

const byFewest = (a: WeekMask, b: WeekMask) => blocksIn(a) - blocksIn(b);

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
  const { required } = asked;
  const before = inSearch(candidates, EMPTY_WEEK, pinned);
  const left = inSearch(candidates, blocked, pinned);
  const hoursOf = (picks: readonly Section[]) =>
    conflictOf(
      picks.filter((pick) => !isPinned(pick, pinned)),
      blocked,
    );

  const least: WeekMask[] = [];
  /** Every Schedule of these candidates, for the hours each one asks to free. */
  const look = (list: readonly Candidate[]) =>
    generateSchedules(
      list,
      { ...asked, credits: { ...asked.credits, min: 0 }, keep: 1 },
      (picks) => {
        addLeast(least, hoursOf(picks));
        return null;
      },
      outOfTime,
    ).complete;
  const needed = before.filter((c) =>
    fulfilledBy(c).some((code) => required.includes(code)),
  );
  // With nothing required, one Section alone is already a Schedule.
  const lists = required.length > 0 ? [needed] : before.map((c) => [c]);
  const seen = lists.every(look);

  const options = least.sort(byFewest).slice(0, MOST);
  const releases = options.flatMap((week): Release[] => {
    // The hours came from a Schedule: without time to count, that one is what is known.
    if (outOfTime()) return [{ week, found: 1, complete: false }];
    const { found, complete } = generateSchedules(
      grouped(inSearch(candidates, subtract(blocked, week), pinned)),
      { ...asked, keep: 1 },
      () => null,
      outOfTime,
    );
    if (complete && found === 0) return [];
    return [{ week, found: Math.max(1, found), complete }];
  });

  const lost = required.flatMap((course): LostCourse[] => {
    if (waysTo(course, left).length > 0) return [];
    const weeks: WeekMask[] = [];
    for (const { sections } of waysTo(course, before)) {
      for (const section of sections) addLeast(weeks, hoursOf([section]));
    }
    if (weeks.length === 0) return [];
    return [{ course, weeks: weeks.sort(byFewest).slice(0, MOST) }];
  });

  return {
    releases: releases.sort(
      (a, b) => byFewest(a.week, b.week) || b.found - a.found,
    ),
    searched: seen && releases.length === options.length,
    lost,
  };
}
