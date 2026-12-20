import type { Context } from "../criteria/criteria";
import { factsOf } from "../criteria/facts";
import type { CreditRange, TravelMinutes } from "../engine/constraints";
import { type Candidate, generateSchedules } from "../engine/generate";
import type { Section } from "../engine/section";
import { CONDITION_IDS, conditionsOf } from "../guide/conditions";
import { type Left, sectionKey } from "../guide/next-question";
import { type ScorePart, breakdownOf, scoreOf } from "../scoring/score";
import type { Weights } from "../scoring/weights";

/** Everything the search needs, as plain data: it has to cross to a Web Worker. */
export interface PlanRequest {
  readonly candidates: readonly Candidate[];
  readonly credits: CreditRange;
  readonly required: readonly string[];
  readonly keep: number;
  readonly weights: Weights;
  readonly context: Context;
  /** The answers of the guided path, as the mask of `maskFor`; absent outside it. */
  readonly guide?: { readonly must: number };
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

/** How many Schedules appear if one required Course becomes optional. */
export interface Drop {
  readonly course: string;
  readonly found: number;
}

export interface Plan {
  readonly schedules: readonly PlannedSchedule[];
  readonly found: number;
  /** Filled only when nothing fits: the required Courses worth letting go, best first. */
  readonly drops: readonly Drop[];
  readonly guide?: GuideCounts;
}

export function plan(request: PlanRequest, travelMinutes: TravelMinutes): Plan {
  const { candidates, weights, context, guide, ...rules } = request;
  const tally = Array.from({ length: 1 << CONDITION_IDS.length }, () => 0);
  const sections: Record<string, number> = {};
  let left = 0;
  const score = (picks: readonly Section[]) => {
    const facts = factsOf(picks);
    if (guide) {
      const met = conditionsOf(facts, context);
      tally[met] += 1;
      if ((met & guide.must) !== guide.must) return null;
      left += 1;
      for (const pick of picks) {
        const key = sectionKey(pick);
        sections[key] = (sections[key] ?? 0) + 1;
      }
    }
    return scoreOf(facts, context, weights);
  };
  const { schedules, found } = generateSchedules(
    candidates,
    { ...rules, travelMinutes },
    score,
  );
  const drops =
    found > 0
      ? []
      : rules.required
          .map((course) => ({
            course,
            found: generateSchedules(
              candidates,
              {
                ...rules,
                required: rules.required.filter((other) => other !== course),
                keep: 1,
                travelMinutes,
              },
              () => 0,
            ).found,
          }))
          .filter((drop) => drop.found > 0)
          .sort((a, b) => b.found - a.found);
  return {
    found,
    drops,
    ...(guide && { guide: { tally, left, sections } }),
    schedules: schedules.map(({ picks, score }) => ({
      picks,
      score,
      parts: breakdownOf(factsOf(picks), context, weights),
    })),
  };
}
