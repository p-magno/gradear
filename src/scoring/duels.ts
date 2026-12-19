import { type CriterionId } from "../criteria/criteria";
import { type Tier, CRITERION_IDS, TIERS } from "./weights";

const ROWS = Object.keys(TIERS) as Tier[];

/** A Criterion only counts as different when the values are at least this far apart (0 to 1). */
export const MARGIN = 0.2;
const BEST_SCHEDULES = 6;
/** 3/5 - 2/5 is a hair under 0.2 in floating point. */
const EPSILON = 1e-9;

/** Whether two values of a Criterion are far enough apart to matter. */
export function isRelevant(gap: number): boolean {
  return Math.abs(gap) >= MARGIN - EPSILON;
}

/** From 0 to 1 for each Criterion, as `CRITERIA[id].measure` gives. */
export type Values = Readonly<Record<CriterionId, number>>;

export interface DuelCandidate {
  readonly key: string;
  /** From 0 to 100. */
  readonly score: number;
  readonly values: Values;
}

/** Moves a Tier by rows (positive goes toward "S"), staying on the scale. */
export function moveTier(tier: Tier, steps: number): Tier {
  const row = ROWS.indexOf(tier) - steps;
  return ROWS[Math.min(ROWS.length - 1, Math.max(0, row))];
}

export interface DuelResult {
  readonly tiers: Readonly<Record<CriterionId, Tier>>;
  /** The Criteria that went up a row, to tell the Student. */
  readonly raised: readonly CriterionId[];
  readonly lowered: readonly CriterionId[];
}

/**
 * The Student picked `chosen` over `other`: each Criterion where it is better by at least
 * MARGIN goes up one row, and each one where it is worse goes down one row.
 */
export function resolveDuel(
  tiers: Readonly<Record<CriterionId, Tier>>,
  chosen: Values,
  other: Values,
): DuelResult {
  const next = { ...tiers };
  const raised: CriterionId[] = [];
  const lowered: CriterionId[] = [];
  for (const id of CRITERION_IDS) {
    const gap = chosen[id] - other[id];
    const steps = !isRelevant(gap) ? 0 : gap > 0 ? 1 : -1;
    next[id] = moveTier(tiers[id], steps);
    if (next[id] !== tiers[id]) (steps > 0 ? raised : lowered).push(id);
  }
  return { tiers: next, raised, lowered };
}

export function duelKey(a: DuelCandidate, b: DuelCandidate): string {
  return a.key < b.key ? `${a.key}|${b.key}` : `${b.key}|${a.key}`;
}

function distance(
  a: DuelCandidate,
  b: DuelCandidate,
  ids: readonly CriterionId[],
): number {
  return ids.reduce(
    (sum, id) => sum + Math.abs(a.values[id] - b.values[id]),
    0,
  );
}

/**
 * The pair, among the best Schedules, whose Criteria differ the most, so that the answer
 * teaches something. Null when there is nothing worth asking.
 */
export function pickDuel(
  candidates: readonly DuelCandidate[],
  {
    top = BEST_SCHEDULES,
    asked = new Set<string>(),
    ids = CRITERION_IDS,
  }: {
    top?: number;
    asked?: ReadonlySet<string>;
    ids?: readonly CriterionId[];
  } = {},
): readonly [DuelCandidate, DuelCandidate] | null {
  const best = [...candidates].sort((a, b) => b.score - a.score).slice(0, top);
  let pair: readonly [DuelCandidate, DuelCandidate] | null = null;
  let widest = 0;
  for (const [i, a] of best.entries()) {
    for (const b of best.slice(i + 1)) {
      if (asked.has(duelKey(a, b))) continue;
      const apart = distance(a, b, ids);
      const differs = ids.some((id) => isRelevant(a.values[id] - b.values[id]));
      if (differs && apart > widest) {
        widest = apart;
        pair = [a, b];
      }
    }
  }
  return pair;
}
