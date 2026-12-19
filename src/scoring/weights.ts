import { type CriterionId, CRITERIA } from "../criteria/criteria";

/** How much each Criterion counts; only the proportion between them matters. */
export type Weights = Readonly<Record<CriterionId, number>>;

/** The priority list, from the most important row to "I don't care". */
export const TIERS = { S: 8, A: 4, B: 2, C: 1, off: 0 } as const;
export type Tier = keyof typeof TIERS;

export const CRITERION_IDS = Object.keys(CRITERIA) as CriterionId[];

/** The points of the Character sheet, used as Weights; a Criterion left out counts 0. */
export function weightsFromPoints(
  points: Partial<Record<CriterionId, number>>,
): Weights {
  const entries = CRITERION_IDS.map((id) => {
    const weight = points[id] ?? 0;
    if (!Number.isFinite(weight) || weight < 0) {
      throw new RangeError(`Invalid weight ${weight} for ${id}`);
    }
    return [id, weight] as const;
  });
  return Object.fromEntries(entries) as Weights;
}

export const NO_WEIGHTS: Weights = weightsFromPoints({});

export function weightsFromTiers(
  tiers: Partial<Record<CriterionId, Tier>>,
): Weights {
  return weightsFromPoints(
    Object.fromEntries(
      Object.entries(tiers).map(([id, tier]) => [id, TIERS[tier]]),
    ),
  );
}
