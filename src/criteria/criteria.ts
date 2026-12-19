import { minutes } from "../engine/clock";
import { type WeekMask, EMPTY_WEEK } from "../engine/week-mask";
import type { DayMeeting, Facts } from "./facts";

export type Shift = "morning" | "afternoon" | "evening";

/** What the Criteria need to know besides the Schedule itself. */
export interface Context {
  readonly shift: Shift | null;
  /** By Professor: from 0 to 1, with the number of reviews behind it. */
  readonly ratings: ReadonlyMap<string, { value: number; reviews: number }>;
  /** By Course: from 0 (easy) to 1 (hard). */
  readonly difficulty: ReadonlyMap<string, number>;
  /** By Course: how many Pending courses need it. */
  readonly unlocks: ReadonlyMap<string, number>;
  /** "I'd rather not have class here." */
  readonly avoid: WeekMask;
}

export const NO_CONTEXT: Context = {
  shift: null,
  ratings: new Map(),
  difficulty: new Map(),
  unlocks: new Map(),
  avoid: EMPTY_WEEK,
};

export interface Criterion {
  readonly label: string;
  /** From 0 (worst) to 1 (best). Runs for every Schedule, so it builds no text. */
  readonly measure: (facts: Facts, context: Context) => number;
  /** One sentence for the Student, in Portuguese. Runs only for the Schedules shown. */
  readonly explain: (facts: Facts, context: Context) => string;
}

/** No data is neither good nor bad (ADR 0010). */
const NEUTRAL = 0.5;
/** The break SIGAA's timetable puts between some blocks; it is not waiting time. */
const BREAK = 10;
const LUNCH = { from: minutes("11:30"), to: minutes("14:00"), needs: 60 };
const ENOUGH_FREE_DAYS = 3;
const TOO_MUCH_WAITING = 10 * 60;
const LONGEST_GOOD_RUN = 4;
const HARD = 0.6;
const AFTERNOON = minutes("12:55");
const EVENING = minutes("18:00");

function count(n: number, one: string, many: string): string {
  return `${n} ${n === 1 ? one : many}`;
}

function sum(values: readonly number[]): number {
  return values.reduce((total, value) => total + value, 0);
}

function average(values: readonly number[]): number {
  return values.length === 0 ? NEUTRAL : sum(values) / values.length;
}

function clamp(value: number): number {
  return Math.min(1, Math.max(0, value));
}

function busyDays({ days }: Facts): (readonly DayMeeting[])[] {
  return days.filter((day) => day.length > 0);
}

function hasLunch(day: readonly DayMeeting[]): boolean {
  let free = LUNCH.from;
  for (const { starts, ends } of day) {
    if (Math.min(minutes(starts), LUNCH.to) - free >= LUNCH.needs) return true;
    free = Math.max(free, minutes(ends));
  }
  return LUNCH.to - free >= LUNCH.needs;
}

function freeWeekdays({ days }: Facts): number {
  return days.slice(0, 5).filter((day) => day.length === 0).length;
}

/** The pauses of one day, in minutes, in the order of the clock. */
function pauses(day: readonly DayMeeting[]): number[] {
  return day
    .slice(1)
    .map((next, i) => minutes(next.starts) - minutes(day[i].ends));
}

function waiting({ days }: Facts): number {
  return sum(days.flatMap(pauses).filter((pause) => pause > BREAK));
}

function lonelyDays(facts: Facts): number {
  return busyDays(facts).filter((day) =>
    day.every(({ course }) => course === day[0].course),
  ).length;
}

function longestRun({ days }: Facts): number {
  let longest = 0;
  for (const day of days) {
    let run = day.length > 0 ? 1 : 0;
    longest = Math.max(longest, run);
    for (const pause of pauses(day)) {
      run = pause > BREAK ? 1 : run + 1;
      longest = Math.max(longest, run);
    }
  }
  return longest;
}

function shiftOf({ starts }: DayMeeting): Shift {
  const at = minutes(starts);
  if (at < AFTERNOON) return "morning";
  return at < EVENING ? "afternoon" : "evening";
}

const SHIFT_NAMES: Record<Shift, string> = {
  morning: "de manhã",
  afternoon: "à tarde",
  evening: "à noite",
};

function inShift({ days }: Facts, shift: Shift): { hits: number; all: number } {
  const meetings = days.flat();
  const hits = meetings.filter((meeting) => shiftOf(meeting) === shift).length;
  return { hits, all: meetings.length };
}

/** The rating of each Section that has at least one reviewed Professor. */
function rated({ picks }: Facts, { ratings }: Context): number[] {
  return picks.flatMap(({ professors }) => {
    const known = professors.flatMap((name) => ratings.get(name)?.value ?? []);
    return known.length > 0 ? [average(known)] : [];
  });
}

function difficulties({ picks }: Facts, { difficulty }: Context): number[] {
  return picks.flatMap(({ course }) => difficulty.get(course) ?? []);
}

function unlocked({ picks }: Facts, { unlocks }: Context): number {
  return sum(picks.map(({ course }) => unlocks.get(course) ?? 0));
}

function freeShares({ picks }: Facts): number[] {
  return picks.flatMap(({ seats }) =>
    seats ? [clamp(1 - seats.taken / Math.max(1, seats.offered))] : [],
  );
}

function ones(bits: number): number {
  let total = 0;
  for (let rest = bits; rest !== 0; rest &= rest - 1) total += 1;
  return total;
}

function avoided({ picks }: Facts, { avoid }: Context) {
  return {
    marked: sum(avoid.map(ones)),
    hits: sum(
      picks.flatMap(({ week }) => week.map((d, i) => ones(d & avoid[i]))),
    ),
  };
}

export const CRITERIA = {
  freeLunch: {
    label: "Almoço livre",
    measure: (facts) =>
      average(busyDays(facts).map((d) => Number(hasLunch(d)))),
    explain: (facts) => {
      const days = busyDays(facts);
      return `Almoço livre em ${days.filter(hasLunch).length} de ${count(days.length, "dia", "dias")} com aula`;
    },
  },
  freeDays: {
    label: "Dias livres",
    measure: (facts) => clamp(freeWeekdays(facts) / ENOUGH_FREE_DAYS),
    explain: (facts) => {
      const free = freeWeekdays(facts);
      const days = count(free, "dia livre", "dias livres");
      return `${free === 0 ? "Nenhum dia livre" : days} de segunda a sexta`;
    },
  },
  noWeekend: {
    label: "Sem sábado",
    measure: ({ days }) => Number(days[5].length === 0),
    explain: ({ days }) =>
      `${days[5].length === 0 ? "Sem" : "Tem"} aula no sábado`,
  },
  fewGaps: {
    label: "Poucos buracos",
    measure: (facts) => clamp(1 - waiting(facts) / TOO_MUCH_WAITING),
    explain: (facts) => {
      const total = waiting(facts);
      if (total === 0) return "Nenhum buraco entre as aulas";
      const rest = String(total % 60).padStart(2, "0");
      return `${Math.floor(total / 60)}h${rest} de espera entre aulas na semana`;
    },
  },
  compactDays: {
    label: "Viagem que compensa",
    measure: (facts) =>
      1 - lonelyDays(facts) / Math.max(1, busyDays(facts).length),
    explain: (facts) => {
      const lonely = lonelyDays(facts);
      return `${lonely === 0 ? "Nenhum dia" : count(lonely, "dia", "dias")} com uma aula só`;
    },
  },
  shortRuns: {
    label: "Sem maratona",
    measure: (facts) =>
      clamp(1 - (longestRun(facts) - LONGEST_GOOD_RUN) / LONGEST_GOOD_RUN),
    explain: (facts) =>
      `No máximo ${count(longestRun(facts), "aula seguida", "aulas seguidas")}`,
  },
  preferredShift: {
    label: "Turno preferido",
    measure: (facts, { shift }) => {
      if (!shift) return NEUTRAL;
      const { hits, all } = inShift(facts, shift);
      return hits / Math.max(1, all);
    },
    explain: (facts, { shift }) => {
      if (!shift) return "Você não escolheu um turno";
      const { hits, all } = inShift(facts, shift);
      return `${hits} de ${count(all, "aula", "aulas")} ${SHIFT_NAMES[shift]}`;
    },
  },
  professorRating: {
    label: "Professores bem avaliados",
    measure: (facts, context) => {
      const known = rated(facts, context);
      const missing = facts.picks.length - known.length;
      return (sum(known) + missing * NEUTRAL) / Math.max(1, facts.picks.length);
    },
    explain: (facts, context) => {
      const known = rated(facts, context);
      if (known.length === 0) return "Nenhum professor com avaliação: neutro";
      return `Nota média dos professores: ${Math.round(average(known) * 100)}% (${known.length} de ${count(facts.picks.length, "turma", "turmas")} com avaliação)`;
    },
  },
  difficultyBalance: {
    label: "Dificuldade equilibrada",
    measure: (facts, context) => {
      const known = difficulties(facts, context);
      if (known.length === 0) return NEUTRAL;
      return 1 - known.filter((d) => d > HARD).length / facts.picks.length;
    },
    explain: (facts, context) => {
      const known = difficulties(facts, context);
      if (known.length === 0) return "Sem dados de dificuldade: neutro";
      const hard = known.filter((d) => d > HARD).length;
      if (hard === 0) return "Nenhuma matéria difícil";
      return `${hard} de ${count(facts.picks.length, "matéria", "matérias")} ${hard === 1 ? "é difícil" : "são difíceis"}`;
    },
  },
  unlocks: {
    label: "Libera matérias",
    measure: (facts, context) => {
      const all = sum([...context.unlocks.values()]);
      return all === 0 ? NEUTRAL : clamp(unlocked(facts, context) / all);
    },
    explain: (facts, context) => {
      if (context.unlocks.size === 0)
        return "Sem dados de pré-requisitos: neutro";
      return `Libera ${count(unlocked(facts, context), "matéria", "matérias")} para depois`;
    },
  },
  seatsLeft: {
    label: "Vagas sobrando",
    measure: (facts) => average(freeShares(facts)),
    explain: (facts) => {
      const shares = freeShares(facts);
      if (shares.length === 0) return "Sem dados de vagas: neutro";
      const full = shares.filter((share) => share === 0).length;
      if (full === 0) return "Nenhuma turma lotada";
      return `${full} de ${count(facts.picks.length, "turma", "turmas")} ${full === 1 ? "está lotada" : "estão lotadas"}`;
    },
  },
  avoidedSlots: {
    label: "Horários que quero evitar",
    measure: (facts, context) => {
      const { hits, marked } = avoided(facts, context);
      return marked === 0 ? 1 : clamp(1 - hits / marked);
    },
    explain: (facts, context) => {
      const { hits, marked } = avoided(facts, context);
      if (marked === 0) return "Você não marcou horário para evitar";
      return `${hits} de ${count(marked, "horário", "horários")} que você quer evitar ${hits === 1 ? "tem" : "têm"} aula`;
    },
  },
} as const satisfies Record<string, Criterion>;

export type CriterionId = keyof typeof CRITERIA;
