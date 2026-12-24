import { minutes } from "../engine/clock";
import { type WeekMask, EMPTY_WEEK } from "../engine/week-mask";
import type { DayMeeting, Facts } from "./facts";

export type Shift = "morning" | "afternoon" | "evening";

/** How many took a Course and how many passed, as the university published it. */
export interface OfficialCount {
  /** Absent when the source gives only a percentage. */
  readonly students?: number;
  readonly passed?: number;
  /** Withdrawals inside `students`. Absent when the source does not count them. */
  readonly withdrawn?: number;
}

/** What the Criteria need to know besides the Schedule itself. */
export interface Context {
  readonly shift: Shift | null;
  /** By Professor: from 0 to 1, with the number of reviews behind it. */
  readonly ratings: ReadonlyMap<string, { value: number; reviews: number }>;
  /** By Course: from 0 (easy) to 1 (hard). */
  readonly difficulty: ReadonlyMap<string, number>;
  /** By Course: the official count of the whole Course, never of a Professor. */
  readonly passRates: ReadonlyMap<string, OfficialCount>;
  /**
   * The Pending courses that cannot be taken yet: for each one, the alternatives of
   * Courses still missing.
   */
  readonly locked: readonly (readonly (readonly string[])[])[];
  /** Whether any Section says how many seats it has left. */
  readonly seatsKnown: boolean;
  /** "I'd rather not have class here." */
  readonly avoid: WeekMask;
}

export const NO_CONTEXT: Context = {
  shift: null,
  ratings: new Map(),
  difficulty: new Map(),
  passRates: new Map(),
  locked: [],
  seatsKnown: false,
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
const LOW_PASS_RATE = 0.6;
const ENOUGH_STUDENTS = 30;
const AFTERNOON = "12:55";
const EVENING = "18:00";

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

export function shiftOf({ starts }: DayMeeting): Shift {
  // Meeting times are zero-padded HH:MM and sort chronologically.
  if (starts < AFTERNOON) return "morning";
  return starts < EVENING ? "afternoon" : "evening";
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

function known<T>(values: readonly (T | null)[]): T[] {
  return values.filter((value) => value !== null);
}

/** Mean over everything, with what is unknown in the middle of the scale. */
function averageWithUnknown(values: readonly (number | null)[]): number {
  return average(values.map((value) => value ?? NEUTRAL));
}

function ratings({ picks }: Facts, { ratings }: Context) {
  return picks.map(({ professors }) => {
    const each = professors.map((name) => {
      const rating = ratings.get(name);
      return rating && rating.reviews > 0 ? rating.value : null;
    });
    return known(each).length > 0 ? averageWithUnknown(each) : null;
  });
}

/**
 * The share who passed, without the withdrawals: most sources do not count them. Null when the
 * students are unknown or too few (ADR 0054).
 */
function passShare({ students = 0, passed, withdrawn = 0 }: OfficialCount) {
  const stayed = students - withdrawn;
  if (passed === undefined || stayed < ENOUGH_STUDENTS) return null;
  return passed / stayed;
}

/** Whether the opinions or the official Pass rates tell how hard any Course is. */
export function knowsDifficulty({ difficulty, passRates }: Context): boolean {
  return (
    difficulty.size > 0 ||
    [...passRates.values()].some((count) => passShare(count) !== null)
  );
}

/**
 * 0 for a hard Course, 1 for any other, null when its difficulty is unknown. The opinions or the
 * official Pass rate are enough to call it hard, each one alone.
 */
function notHard({ picks }: Facts, { difficulty, passRates }: Context) {
  return picks.map(({ course }) => {
    const opinion = difficulty.get(course) ?? null;
    const count = passRates.get(course);
    const passed = count ? passShare(count) : null;
    if (opinion === null && passed === null) return null;
    return Number((opinion ?? 0) <= HARD && (passed ?? 1) >= LOW_PASS_RATE);
  });
}

function unlocked({ picks }: Facts, { locked }: Context): number {
  const taken = new Set(picks.map(({ course }) => course));
  return locked.filter((alternatives) =>
    alternatives.some((missing) => missing.every((code) => taken.has(code))),
  ).length;
}

function freeShares({ picks }: Facts) {
  return picks.map(({ seats }) => {
    if (!seats) return null;
    return seats.offered > 0 ? clamp(1 - seats.taken / seats.offered) : 0;
  });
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
      return `${lonely === 0 ? "Nenhum dia" : count(lonely, "dia", "dias")} com uma disciplina só`;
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
      return all === 0 ? NEUTRAL : hits / all;
    },
    explain: (facts, { shift }) => {
      if (!shift) return "Você não escolheu um turno";
      const { hits, all } = inShift(facts, shift);
      return `${hits} de ${count(all, "aula", "aulas")} ${SHIFT_NAMES[shift]}`;
    },
  },
  professorRating: {
    label: "Professores bem avaliados",
    measure: (facts, context) => averageWithUnknown(ratings(facts, context)),
    explain: (facts, context) => {
      const rated = known(ratings(facts, context));
      if (rated.length === 0) return "Nenhum professor com avaliação: neutro";
      return `Nota média dos professores: ${Math.round(average(rated) * 100)}% (${rated.length} de ${count(facts.picks.length, "turma", "turmas")} com avaliação)`;
    },
  },
  difficultyBalance: {
    label: "Dificuldade equilibrada",
    measure: (facts, context) => averageWithUnknown(notHard(facts, context)),
    explain: (facts, context) => {
      const all = facts.picks.length;
      const judged = known(notHard(facts, context));
      if (judged.length === 0) return "Sem dados de dificuldade: neutro";
      const unknown = all - judged.length;
      const rest = unknown === 0 ? "" : ` (${unknown} sem dados)`;
      const hard = judged.filter((value) => value === 0).length;
      if (hard === 0) return `Nenhuma disciplina difícil${rest}`;
      return `${hard} de ${count(all, "disciplina", "disciplinas")} ${hard === 1 ? "é difícil" : "são difíceis"}${rest}`;
    },
  },
  unlocks: {
    label: "Libera disciplinas",
    measure: (facts, context) =>
      context.locked.length === 0
        ? NEUTRAL
        : unlocked(facts, context) / context.locked.length,
    explain: (facts, context) => {
      const all = context.locked.length;
      if (all === 0) return "Sem dados de pré-requisitos: neutro";
      return `Libera ${unlocked(facts, context)} de ${count(all, "disciplina", "disciplinas")} para depois`;
    },
  },
  seatsLeft: {
    label: "Vagas sobrando",
    measure: (facts) => averageWithUnknown(freeShares(facts)),
    explain: (facts) => {
      const shares = known(freeShares(facts));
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
      if (hits === 0) return "Nenhuma aula nos horários que você quer evitar";
      return `${hits} de ${count(marked, "horário", "horários")} que você quer evitar ${hits === 1 ? "tem" : "têm"} aula`;
    },
  },
} as const satisfies Record<string, Criterion>;

export type CriterionId = keyof typeof CRITERIA;
