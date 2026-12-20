import type { CriterionId } from "../criteria/criteria";
import { type Tier, CRITERION_IDS } from "../scoring/weights";
import { type ConditionId, CONDITIONS, maskFor } from "./conditions";

/** A specific weekday replaces the previous day choice in the same priority slot. */
export function toggleAnswer(
  chosen: readonly ConditionId[],
  id: ConditionId,
): ConditionId[] {
  if (chosen.includes(id)) return chosen.filter((answer) => answer !== id);
  const keep =
    CONDITIONS[id].criterion === "freeDays"
      ? chosen.filter((answer) => CONDITIONS[answer].criterion !== "freeDays")
      : chosen;
  return [...keep, id];
}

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
  for (const id of want) {
    const { criterion } = CONDITIONS[id];
    if (criterion) tiers[criterion] = "S";
  }
  for (const id of avoid) {
    const { criterion } = CONDITIONS[id];
    if (criterion && RANK.indexOf(tiers[criterion]) < RANK.indexOf("A")) {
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

/**
 * The priorities from before the answers. When the ones in use are not what the path left, the
 * student moved them by hand in the meantime: theirs win, and become the new starting point.
 */
export function baseOf(
  before: Readonly<Record<CriterionId, Tier>> | null,
  now: Readonly<Record<CriterionId, Tier>>,
  want: readonly ConditionId[],
  avoid: readonly ConditionId[],
): Readonly<Record<CriterionId, Tier>> {
  if (!before) return now;
  const left = [
    before,
    applyAnswers(before, want, []),
    applyAnswers(before, want, avoid),
  ];
  return left.some((tiers) => changedCriteria(tiers, now).length === 0)
    ? before
    : now;
}
