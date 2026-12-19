import { type Context, type CriterionId, CRITERIA } from "../criteria/criteria";
import type { Facts } from "../criteria/facts";
import { type Weights, CRITERION_IDS } from "./weights";

/** What one Criterion added to the Score, out of what it could add. */
export interface ScorePart {
  readonly id: CriterionId;
  readonly label: string;
  readonly value: number;
  readonly points: number;
  readonly max: number;
  readonly explanation: string;
}

function total(weights: Weights): number {
  return CRITERION_IDS.reduce((sum, id) => sum + weights[id], 0);
}

/** From 0 to 100. Runs for every possible Schedule, so it builds no text. */
export function scoreOf(
  facts: Facts,
  context: Context,
  weights: Weights,
): number {
  let points = 0;
  for (const id of CRITERION_IDS) {
    if (weights[id] === 0) continue;
    points += weights[id] * CRITERIA[id].measure(facts, context);
  }
  return points === 0 ? 0 : (100 * points) / total(weights);
}

/** The Score breakdown, the heaviest Criterion first; the points add up to the Score. */
export function breakdownOf(
  facts: Facts,
  context: Context,
  weights: Weights,
): ScorePart[] {
  const all = total(weights);
  return CRITERION_IDS.filter((id) => weights[id] > 0)
    .sort((a, b) => weights[b] - weights[a])
    .map((id) => {
      const { label, measure, explain } = CRITERIA[id];
      const value = measure(facts, context);
      const max = (100 * weights[id]) / all;
      return {
        id,
        label,
        value,
        points: value * max,
        max,
        explanation: explain(facts, context),
      };
    });
}
