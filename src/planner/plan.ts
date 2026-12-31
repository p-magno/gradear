import type { Context } from "../criteria/criteria";
import { factsOf } from "../criteria/facts";
import type { CreditRange, TravelMinutes } from "../engine/constraints";
import { type Candidate, generateSchedules } from "../engine/generate";
import { type Section, waysOf } from "../engine/section";
import { conditionsOf } from "../guide/conditions";
import { type Left, sectionKey } from "../guide/next-question";
import { type ScorePart, breakdownOf, scoreOf } from "../scoring/score";
import type { Weights } from "../scoring/weights";
import { type Blocked, type Freeing, freeingOf } from "./blocked";
import { groupSameTimes, twinsOf } from "./same-times";
import { type DeadEnd, type Drop, wayOut } from "./way-out";

/** Everything the search needs, as plain data: it has to cross to a Web Worker. */
export interface PlanRequest {
  readonly candidates: readonly Candidate[];
  readonly credits: CreditRange;
  readonly required: readonly string[];
  readonly keep: number;
  readonly weights: Weights;
  readonly context: Context;
  /** Sections, as `sectionKey` writes them, whose Schedules come first; the score stays. */
  readonly preferred?: readonly string[];
  /** Sections whose Schedules come after all the others, whatever they score. */
  readonly avoided?: readonly string[];
  /** The answers of the guided path, as the mask of `maskFor`; absent outside it. */
  readonly guide?: { readonly must: number };
  /**
   * What the hours marked "Não posso" already took out of `candidates` (ADR 0069), only to say
   * which ones to free when nothing fits. Absent or null when they took nothing out.
   */
  readonly blocked?: Blocked | null;
}

/** What the guided path needs to show its funnel and to ask the next question. */
export interface GuideCounts extends Left {
  /** How many Schedules meet exactly each set of Conditions, whatever the answers. */
  readonly tally: readonly number[];
}

export interface PlannedSchedule {
  readonly picks: readonly Section[];
  readonly score: number;
  readonly parts: readonly ScorePart[];
}

export interface Plan {
  readonly schedules: readonly PlannedSchedule[];
  readonly found: number;
  /** False when the search ran out of time: there are more Schedules than `found`. */
  readonly complete: boolean;
  /** Filled only when nothing fits: the smallest sets of required Courses to let go, best first. */
  readonly drops: readonly Drop[];
  /** Only when nothing fits and the search saw everything: why. */
  readonly deadEnd?: DeadEnd;
  /** Only when nothing fits and hours marked "Não posso" took Sections out: which ones to free. */
  readonly freeing?: Freeing;
  readonly guide?: GuideCounts;
}

/** These Sections as a Schedule, with the Score and where it comes from. */
export function scheduleOf(
  picks: readonly Section[],
  { context, weights }: Pick<PlanRequest, "context" | "weights">,
): PlannedSchedule {
  const facts = factsOf(picks);
  return {
    picks,
    score: scoreOf(facts, context, weights),
    parts: breakdownOf(facts, context, weights),
  };
}

/** More than any Score with every Section preferred: one avoided Section is enough to go last. */
const LAST = 1_000_000;

export function plan(
  request: PlanRequest,
  travelMinutes: TravelMinutes,
  outOfTime?: () => boolean,
): Plan {
  const {
    candidates: all,
    weights,
    context,
    guide,
    preferred,
    avoided,
    blocked,
    ...rules
  } = request;
  const first = new Set(preferred);
  const last = new Set(avoided);
  const grouped = (list: readonly Candidate[]) =>
    groupSameTimes(list, { context, weights }, first, last);
  const candidates = grouped(all);
  // Only masks actually seen need entries, even as more optional filters are added.
  const tally: number[] = [];
  const sections: Record<string, number> = {};
  let left = 0;
  const score = (picks: readonly Section[]) => {
    const facts = factsOf(picks);
    if (guide) {
      const met = conditionsOf(facts, context);
      const ways = waysOf(picks);
      tally[met] = (tally[met] ?? 0) + ways;
      if ((met & guide.must) !== guide.must) return null;
      left += ways;
      for (const pick of picks) {
        const key = sectionKey(pick);
        sections[key] = (sections[key] ?? 0) + ways / (pick.ways ?? 1);
      }
    }
    let ahead = 0;
    let behind = 0;
    for (const pick of picks) {
      const key = sectionKey(pick);
      if (first.has(key)) ahead += 1;
      if (last.has(key)) behind += 1;
    }
    // The score goes up to 100: one preferred Section weighs more than any difference in it.
    return scoreOf(facts, context, weights) + 1000 * ahead - LAST * behind;
  };
  const { schedules, found, complete } = generateSchedules(
    candidates,
    { ...rules, travelMinutes },
    score,
    outOfTime,
  );
  /** Sections at the same times appear in as many Schedules as the one that stood for them. */
  for (const section of candidates.flatMap((c) => c.sections)) {
    const count = sections[sectionKey(section)];
    if (count === undefined) continue;
    for (const { sections: offered } of all) {
      for (const twin of twinsOf(section, offered)) {
        sections[sectionKey(twin)] = count;
      }
    }
  }
  /** Only a search that saw everything can say that nothing fits. */
  const nothing = found === 0 && complete;
  // First the hours to free: with little time left, they are what the student can change here.
  const freeing =
    nothing && blocked
      ? freeingOf(blocked, { ...rules, travelMinutes }, grouped, outOfTime)
      : null;
  const stuck = nothing
    ? wayOut(candidates, { ...rules, travelMinutes }, outOfTime)
    : null;
  return {
    found,
    complete,
    drops: stuck?.drops ?? [],
    ...(stuck && { deadEnd: stuck.deadEnd }),
    ...(freeing && { freeing }),
    ...(guide && { guide: { tally, left, sections } }),
    schedules: schedules.map(({ picks }) => scheduleOf(picks, request)),
  };
}
