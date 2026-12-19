import type { Context } from "../criteria/criteria";
import { factsOf } from "../criteria/facts";
import type { CreditRange, TravelMinutes } from "../engine/constraints";
import { type Candidate, generateSchedules } from "../engine/generate";
import type { Section } from "../engine/section";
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
}

export function plan(request: PlanRequest, travelMinutes: TravelMinutes): Plan {
  const { candidates, weights, context, ...rules } = request;
  const score = (picks: readonly Section[]) =>
    scoreOf(factsOf(picks), context, weights);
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
    schedules: schedules.map(({ picks, score }) => ({
      picks,
      score,
      parts: breakdownOf(factsOf(picks), context, weights),
    })),
  };
}
