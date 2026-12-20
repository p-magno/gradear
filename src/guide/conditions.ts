import {
  type Context,
  type Criterion,
  type CriterionId,
  CRITERIA,
} from "../criteria/criteria";
import type { Facts } from "../criteria/facts";

/** Something the guided path asks about a week, answered with yes or no (ADR 0032). */
export interface Condition {
  /** "O que não pode faltar" asks for it; "o que estraga" drops the weeks without it. */
  readonly asks: "want" | "avoid";
  readonly label: string;
  readonly detail: string;
  readonly criterion: CriterionId;
  /** The least the Criterion may measure, from 0 to 1. */
  readonly atLeast: number;
}

/** Waiting in a whole week, on the scale of the Criterion (ten hours is the worst). */
const TWO_HOURS = 0.8;
const FIVE_HOURS = 0.5;

export const CONDITIONS = {
  freeSaturday: {
    asks: "want",
    label: "Sábado livre",
    detail: "Todas as aulas de segunda a sexta",
    criterion: "noWeekend",
    atLeast: 1,
  },
  lunchEveryDay: {
    asks: "want",
    label: "Almoço livre todo dia",
    detail: "Uma hora para comer entre 11h30 e 14h",
    criterion: "freeLunch",
    atLeast: 1,
  },
  aFreeDay: {
    asks: "want",
    label: "Um dia livre na semana",
    detail: "Um dia de segunda a sexta sem aula",
    criterion: "freeDays",
    atLeast: 1 / 3,
  },
  littleWaiting: {
    asks: "want",
    label: "Quase sem espera",
    detail: "Até 2 horas de buraco na semana toda",
    criterion: "fewGaps",
    atLeast: TWO_HOURS,
  },
  neverForOneClass: {
    asks: "avoid",
    label: "Ir à UnB por uma disciplina só",
    detail: "Sai a grade que tem um dia assim",
    criterion: "compactDays",
    atLeast: 1,
  },
  noMarathon: {
    asks: "avoid",
    label: "Maratona de aulas",
    detail: "Sai a grade com mais de 4 aulas seguidas",
    criterion: "shortRuns",
    atLeast: 1,
  },
  lunchMostDays: {
    asks: "avoid",
    label: "Ficar sem almoço",
    detail: "Sai a grade sem hora de almoço na maioria dos dias",
    criterion: "freeLunch",
    atLeast: 0.5,
  },
  noLongWaiting: {
    asks: "avoid",
    label: "Esperar horas entre as aulas",
    detail: "Sai a grade com mais de 5 horas de buraco na semana",
    criterion: "fewGaps",
    atLeast: FIVE_HOURS,
  },
} as const satisfies Record<string, Condition>;

export type ConditionId = keyof typeof CONDITIONS;
export const CONDITION_IDS = Object.keys(CONDITIONS) as ConditionId[];

/** 1/3 and 1 - 2/10 are not exact in floating point. */
const EPSILON = 1e-9;

/** One bit per Condition, in the order of `CONDITION_IDS`. */
export function maskFor(ids: readonly ConditionId[]): number {
  return ids.reduce((mask, id) => mask | (1 << CONDITION_IDS.indexOf(id)), 0);
}

const CHECKS = CONDITION_IDS.map((id) => {
  const { criterion, atLeast } = CONDITIONS[id];
  const { measure }: Criterion = CRITERIA[criterion];
  return { measure, atLeast, bit: maskFor([id]) };
});

/** The Conditions a Schedule meets. Runs for every possible Schedule. */
export function conditionsOf(facts: Facts, context: Context): number {
  let mask = 0;
  for (const { measure, atLeast, bit } of CHECKS) {
    if (measure(facts, context) >= atLeast - EPSILON) mask |= bit;
  }
  return mask;
}

/**
 * How many Schedules meet everything in `must`. `tally[m]` is how many meet exactly the
 * Conditions in `m`, so a single search answers every combination of answers.
 */
export function countWith(tally: readonly number[], must: number): number {
  return tally.reduce(
    (sum, count, mask) => ((mask & must) === must ? sum + count : sum),
    0,
  );
}
