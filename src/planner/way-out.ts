import {
  type CreditRange,
  type TravelMinutes,
  compatible,
} from "../engine/constraints";
import { type Candidate, generateSchedules } from "../engine/generate";
import type { Meeting, Section } from "../engine/section";
import { EMPTY_WEEK } from "../engine/week-mask";

/** Two required Courses that no Schedule can have together, whatever the Sections. */
export interface Clash {
  readonly courses: readonly [string, string];
  /** Where their classes fall on each other, all the Sections counted. */
  readonly meetings: readonly Meeting[];
  /** Some of the Sections only miss each other by the trip between two campuses. */
  readonly trip: boolean;
}

/** More options than this are a list to read, not a choice. */
export const MOST = 6;

/** Required Courses that, once optional, let Schedules appear: never more of them than needed. */
export interface Drop {
  readonly courses: readonly string[];
  /** At least one: an option is only here when a Schedule was seen. */
  readonly found: number;
  /** False when the time ended before the count did: there are at least `found`. */
  readonly complete: boolean;
}

/** Why nothing fits. Each part is only true when it was proved. */
export interface DeadEnd {
  readonly clashes: readonly Clash[];
  /** The required Courses pass the credits allowed, wherever their classes are. */
  readonly tooManyCredits: boolean;
  /** No pair clashes and the credits are fine, but the whole set does not fit. */
  readonly together: boolean;
  /** False when the time ended first: there may be other `drops`, or some when there are none. */
  readonly searched: boolean;
  /** There are other options as small as these, left out of `drops`. */
  readonly more: boolean;
}

export interface WayOut {
  readonly drops: readonly Drop[];
  readonly deadEnd: DeadEnd;
}

export interface Asked {
  readonly credits: CreditRange;
  readonly required: readonly string[];
  readonly travelMinutes: TravelMinutes;
}

export const fulfilledBy = ({ code, fulfils }: Candidate) => fulfils ?? [code];

/** The candidates that count as this Course, itself or an Alternative. */
export function waysTo(
  course: string,
  candidates: readonly Candidate[],
): Candidate[] {
  return candidates.filter(
    (c) => c.sections.length > 0 && fulfilledBy(c).includes(course),
  );
}

/** Whether some Schedule exists, or null when the time ended before the answer. */
export function fits(
  candidates: readonly Candidate[],
  asked: Asked,
  outOfTime: () => boolean,
): boolean | null {
  let hit = false;
  const { found, complete } = generateSchedules(
    candidates,
    { ...asked, keep: 1 },
    () => {
      hit = true;
      return null;
    },
    // One Schedule is enough: the rest of them is not worth the time.
    () => hit || outOfTime(),
  );
  if (found > 0) return true;
  return complete ? false : null;
}

/** The clash of two Courses, or null when two of their Sections go together. */
function clashOf(
  a: string,
  b: string,
  candidates: readonly Candidate[],
  travelMinutes: TravelMinutes,
): Clash | null {
  const [waysA, waysB] = [waysTo(a, candidates), waysTo(b, candidates)];
  if (waysA.length === 0 || waysB.length === 0) return null;
  // One candidate that counts as both is taken once, so there is nothing to clash.
  if (waysA.some((way) => waysB.includes(way))) return null;
  const sectionsOf = (ways: readonly Candidate[]): Section[] =>
    ways.flatMap(({ sections }) => sections);
  const shared = new Map<number, Meeting>();
  let trip = false;
  for (const x of sectionsOf(waysA)) {
    for (const y of sectionsOf(waysB)) {
      if (compatible(x, y, travelMinutes)) return null;
      const same = x.meetings.filter((m) =>
        y.meetings.some((n) => n.day === m.day && n.block === m.block),
      );
      if (same.length === 0) trip = true;
      for (const m of same) shared.set(m.day * 100 + m.block, m);
    }
  }
  const meetings = [...shared]
    .sort(([one], [other]) => one - other)
    .map(([, meeting]) => meeting);
  return { courses: [a, b], meetings, trip };
}

/** Every set of this many items, in the order of the list. */
function* setsOf(
  items: readonly string[],
  size: number,
  from = 0,
): Generator<string[]> {
  if (size === 0) {
    yield [];
    return;
  }
  for (let i = from; i <= items.length - size; i++) {
    for (const rest of setsOf(items, size - 1, i + 1)) {
      yield [items[i], ...rest];
    }
  }
}

/**
 * Whether the credits alone keep these Courses apart: the same Courses with no class to clash do
 * not fit in the range either, and would without it. Null when the time ended.
 */
function passCredits(
  candidates: readonly Candidate[],
  { credits, required, travelMinutes }: Asked,
  outOfTime: () => boolean,
): boolean | null {
  const ways = new Set(required.flatMap((code) => waysTo(code, candidates)));
  const timeless = [...ways].map((way) => ({
    ...way,
    sections: way.sections
      .slice(0, 1)
      .map((s) => ({ ...s, meetings: [], week: EMPTY_WEEK })),
  }));
  const upTo = (max: number) =>
    fits(
      timeless,
      { credits: { min: 0, max }, required, travelMinutes },
      outOfTime,
    );
  const within = upTo(credits.max);
  if (within !== false) return within === null ? null : false;
  return upTo(Infinity);
}

/** The pairs that clash; `seen` is false when the time ended before all of them were looked at. */
function clashesOf(
  candidates: readonly Candidate[],
  { required, travelMinutes }: Asked,
  outOfTime: () => boolean,
): { clashes: Clash[]; seen: boolean } {
  const clashes: Clash[] = [];
  for (const [a, b] of setsOf(required, 2)) {
    if (outOfTime()) return { clashes, seen: false };
    const clash = clashOf(a, b, candidates, travelMinutes);
    if (clash) clashes.push(clash);
  }
  return { clashes, seen: true };
}

/** The search without these Courses required. They may still enter a Schedule. */
function without(
  gone: readonly string[],
  candidates: readonly Candidate[],
  asked: Asked,
): [Candidate[], Asked] {
  const required = asked.required.filter((code) => !gone.includes(code));
  const needed = (c: Candidate) =>
    fulfilledBy(c).some((code) => required.includes(code));
  // The ones still required come first: when they do not fit, the others are never tried.
  const ordered = [
    ...candidates.filter(needed),
    ...candidates.filter((c) => !needed(c)),
  ];
  return [ordered, { ...asked, required }];
}

/**
 * The sets of the smallest size that works, up to one more than the options to give. `seen` is
 * false when the time ended first.
 */
function smallestSets(
  candidates: readonly Candidate[],
  asked: Asked,
  clashes: readonly Clash[],
  outOfTime: () => boolean,
): { sets: string[][]; seen: boolean } {
  const sets: string[][] = [];
  for (let size = 1; size <= asked.required.length; size++) {
    for (const gone of setsOf(asked.required, size)) {
      if (outOfTime()) return { sets, seen: false };
      // With both sides of a clash still required, there is nothing to search.
      const settled = clashes.every(({ courses }) =>
        courses.some((code) => gone.includes(code)),
      );
      if (!settled) continue;
      const answer = fits(...without(gone, candidates, asked), outOfTime);
      if (answer === null) return { sets, seen: false };
      if (answer) sets.push(gone);
      if (sets.length > MOST) return { sets, seen: true };
    }
    if (sets.length > 0) break;
  }
  return { sets, seen: true };
}

/**
 * For a search that saw everything and found nothing: what stands in the way, and the smallest
 * sets of required Courses to make optional (ADR 0061). The time is shared with the search, so
 * what could not be proved is left out.
 */
export function wayOut(
  candidates: readonly Candidate[],
  asked: Asked,
  outOfTime: () => boolean = () => false,
): WayOut {
  const present = asked.required.filter(
    (code) => waysTo(code, candidates).length > 0,
  );
  const { clashes, seen } = clashesOf(candidates, asked, outOfTime);
  const heavy = passCredits(
    candidates,
    { ...asked, required: present },
    outOfTime,
  );
  const smallest = smallestSets(candidates, asked, clashes, outOfTime);
  const drops = smallest.sets
    .slice(0, MOST)
    .map((courses) => {
      // `fits` already saw one Schedule: without time to count, that is what is known.
      if (outOfTime()) return { courses, found: 1, complete: false };
      const [ordered, rules] = without(courses, candidates, asked);
      const { found, complete } = generateSchedules(
        ordered,
        { ...rules, keep: 1 },
        () => null,
        outOfTime,
      );
      return { courses, found: Math.max(1, found), complete };
    })
    .sort((a, b) => b.found - a.found);
  return {
    drops,
    deadEnd: {
      clashes,
      tooManyCredits: heavy === true,
      together:
        seen &&
        clashes.length === 0 &&
        heavy === false &&
        present.length > 1 &&
        present.length === asked.required.length,
      searched: smallest.seen,
      more: smallest.sets.length > MOST,
    },
  };
}

export interface ClashGroup extends Omit<Clash, "courses"> {
  readonly courses: readonly string[];
}

/** Courses that all clash with each other at the same times are told once, not pair by pair. */
export function clashGroups(clashes: readonly Clash[]): ClashGroup[] {
  const kindOf = ({ meetings, trip }: Omit<Clash, "courses">) =>
    `${trip} ${meetings.map(({ day, block }) => `${day}.${block}`).join(" ")}`;
  const pairKey = (a: string, b: string) => (a < b ? `${a}+${b}` : `${b}+${a}`);
  const kinds = new Map(
    clashes.map((clash) => [pairKey(...clash.courses), kindOf(clash)]),
  );
  const groups: {
    courses: string[];
    meetings: Clash["meetings"];
    trip: boolean;
  }[] = [];
  for (const { courses, meetings, trip } of clashes) {
    const kind = kindOf({ meetings, trip });
    const alike = (a: string, b: string) => kinds.get(pairKey(a, b)) === kind;
    const home = groups.find(
      (group) =>
        kindOf(group) === kind &&
        courses.every((code) =>
          group.courses.every((other) => other === code || alike(code, other)),
        ),
    );
    if (home) home.courses = [...new Set([...home.courses, ...courses])];
    else groups.push({ courses: [...courses], meetings, trip });
  }
  return groups;
}
