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

export interface Plan {
  readonly schedules: readonly PlannedSchedule[];
  readonly found: number;
}

export function plan(request: PlanRequest, travelMinutes: TravelMinutes): Plan {
  const { candidates, weights, context, ...rules } = request;
  const { schedules, found } = generateSchedules(
    candidates,
    { ...rules, travelMinutes },
    (picks) => scoreOf(factsOf(picks), context, weights),
  );
  return {
    found,
    schedules: schedules.map(({ picks, score }) => ({
      picks,
      score,
      parts: breakdownOf(factsOf(picks), context, weights),
    })),
  };
}
