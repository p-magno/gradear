import {
  type Context,
  type Criterion,
  type CriterionId,
  CRITERIA,
  shiftOf,
} from "../criteria/criteria";
import type { Facts } from "../criteria/facts";

/** Something the guided path asks about a week, answered with yes or no (ADR 0032). */
export interface Condition {
  /** "O que não pode faltar" asks for it; "o que estraga" drops the weeks without it. */
  readonly asks: "want" | "avoid";
  readonly label: string;
  readonly detail: string;
  /** Filters without a scoring preference leave the tiers alone. */
  readonly criterion: CriterionId | null;
  /** The least the Criterion may measure, from 0 to 1. */
  readonly atLeast?: number;
  readonly weekday?: number;
}

/** Waiting in a whole week, on the scale of the Criterion (ten hours is the worst). */
const TWO_HOURS = 0.8;
const FIVE_HOURS = 0.5;

function freeOn(weekday: number, label: string) {
  return {
    asks: "want",
    label,
    detail: "Sem aula nesse dia",
    criterion: "freeDays",
    atLeast: 1,
    weekday,
  } as const;
}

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
  freeMonday: freeOn(0, "Segunda livre"),
  freeTuesday: freeOn(1, "Terça livre"),
  freeWednesday: freeOn(2, "Quarta livre"),
  freeThursday: freeOn(3, "Quinta livre"),
  freeFriday: freeOn(4, "Sexta livre"),
  fewerDays: {
    asks: "want",
    label: "Aulas em menos dias",
    detail: "Pelo menos 3 dias livres de segunda a sexta",
    criterion: null,
  },
  freeMornings: {
    asks: "want",
    label: "Manhãs livres",
    detail: "Sem aula de manhã, inclusive no sábado",
    criterion: null,
  },
  freeAfternoons: {
    asks: "want",
    label: "Tardes livres",
    detail: "Sem aula à tarde, inclusive no sábado",
    criterion: null,
  },
  noLateThenEarly: {
    asks: "avoid",
    label: "Sair à noite e voltar de manhã",
    detail: "Sai a grade com aula à noite e na manhã do dia seguinte",
    criterion: null,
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

const CHECKS = CONDITION_IDS.flatMap((id) => {
  const { criterion, atLeast, weekday }: Condition = CONDITIONS[id];
  if (!criterion || atLeast === undefined) return [];
  const measure: Criterion["measure"] =
    weekday === undefined
      ? CRITERIA[criterion].measure
      : ({ days }) => Number(days[weekday].length === 0);
  return { measure, atLeast, bit: maskFor([id]) };
});

const ANY_FREE_DAY = maskFor(["aFreeDay"]);
const FEWER_DAYS = maskFor(["fewerDays"]);
const FREE_MORNINGS = maskFor(["freeMornings"]);
const FREE_AFTERNOONS = maskFor(["freeAfternoons"]);
const REST = maskFor(["noLateThenEarly"]);

/** Read all three shift filters in one pass, including Friday night to Saturday morning. */
function shiftConditions({ days }: Facts): number {
  let mask = FREE_MORNINGS | FREE_AFTERNOONS | REST;
  let previousEvening = false;
  for (const day of days) {
    let evening = false;
    for (const meeting of day) {
      const shift = shiftOf(meeting);
      if (shift === "morning") {
        mask &= ~FREE_MORNINGS;
        if (previousEvening) mask &= ~REST;
      } else if (shift === "afternoon") mask &= ~FREE_AFTERNOONS;
      else evening = true;
    }
    previousEvening = evening;
  }
  return mask;
}

/** The Conditions a Schedule meets. Runs for every possible Schedule. */
export function conditionsOf(facts: Facts, context: Context): number {
  let mask = shiftConditions(facts);

  for (const { measure, atLeast, bit } of CHECKS) {
    const value = measure(facts, context);
    if (value >= atLeast - EPSILON) mask |= bit;
    if (bit === ANY_FREE_DAY && value === 1) mask |= FEWER_DAYS;
  }
  return mask;
}

/**
 * How many Schedules meet everything in `must`. `tally[m]` is how many meet exactly the
 * Conditions in `m`, so a single search answers every combination of answers.
 */
export function countWith(tally: readonly number[], must: number): number {
  let sum = 0;
  for (const key of Object.keys(tally)) {
    const mask = Number(key);
    if ((mask & must) === must) sum += tally[mask];
  }
  return sum;
}
