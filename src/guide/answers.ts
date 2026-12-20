import type { CriterionId } from "../criteria/criteria";
import { type Tier, CRITERION_IDS } from "../scoring/weights";
import { type ConditionId, CONDITIONS, maskFor } from "./conditions";

const RANK: readonly Tier[] = ["off", "C", "B", "A", "S"];

export const maskOf = (ids: readonly ConditionId[]): number =>
  maskFor([...new Set(ids)]);

/**
 * What the student answered becomes weight (ADR 0032): what cannot be missed counts the most,
 * and what ruins the week counts at least a lot. Never lowers a priority, and always starts
 * again from the priorities the student had before the path.
 */
export function applyAnswers(
  base: Readonly<Record<CriterionId, Tier>>,
  want: readonly ConditionId[],
  avoid: readonly ConditionId[],
): Record<CriterionId, Tier> {
  const tiers = { ...base };
  for (const id of want) tiers[CONDITIONS[id].criterion] = "S";
  for (const id of avoid) {
    const { criterion } = CONDITIONS[id];
    if (RANK.indexOf(tiers[criterion]) < RANK.indexOf("A")) {
      tiers[criterion] = "A";
    }
  }
  return tiers;
}

export function changedCriteria(
  before: Readonly<Record<CriterionId, Tier>>,
  after: Readonly<Record<CriterionId, Tier>>,
): CriterionId[] {
  return CRITERION_IDS.filter((id) => before[id] !== after[id]);
}
