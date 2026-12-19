import type { CriterionId, Shift } from "../criteria/criteria";
import { moveTier } from "./duels";
import { type Tier, CRITERION_IDS } from "./weights";

export type ProfileId =
  | "balanced"
  | "freeDayHunter"
  | "earlyBird"
  | "afternoonPerson"
  | "nightOwl"
  | "lunchLover"
  | "intern"
  | "professorFan"
  | "saturdayHater";

export interface Profile {
  readonly id: ProfileId;
  readonly name: string;
  /** One sentence for the Student, in Portuguese. */
  readonly description: string;
}

/** In the order that breaks a tie. */
export const PROFILES: readonly Profile[] = [
  {
    id: "freeDayHunter",
    name: "Caçador de dia livre",
    description:
      "Prefere juntar as aulas e ter dias inteiros sem ir ao campus.",
  },
  {
    id: "intern",
    name: "Equilibrista do estágio",
    description:
      "Precisa de aulas agrupadas, sem buracos, para caber o trabalho.",
  },
  {
    id: "earlyBird",
    name: "Madrugador",
    description: "Rende mais de manhã e quer a tarde livre.",
  },
  {
    id: "afternoonPerson",
    name: "Tardista",
    description: "Rende melhor à tarde e prefere deixar a manhã livre.",
  },
  {
    id: "nightOwl",
    name: "Coruja",
    description: "Prefere começar tarde e ficar para o fim do dia.",
  },
  {
    id: "lunchLover",
    name: "Mestre do almoço",
    description: "O almoço é sagrado: nada de aula atropelando a refeição.",
  },
  {
    id: "professorFan",
    name: "Fã de professor",
    description: "Escolhe a turma pelo professor antes do horário.",
  },
  {
    id: "saturdayHater",
    name: "Inimigo do sábado",
    description: "Sábado é de folga, sem negociação.",
  },
  {
    id: "balanced",
    name: "Equilibrado",
    description: "Sem manias fortes: todos os critérios contam um pouco.",
  },
];

export interface Option {
  readonly label: string;
  /** Rows to move each Criterion; positive goes toward "S". */
  readonly moves?: Partial<Record<CriterionId, number>>;
  /** Points toward a Profile. */
  readonly leans?: ProfileId;
  readonly shift?: Shift;
  /** The answer that says nothing special. */
  readonly neutral?: boolean;
}

export interface Question {
  readonly id: string;
  readonly text: string;
  readonly options: readonly Option[];
}

export const QUESTIONS: readonly Question[] = [
  {
    id: "work",
    text: "Você trabalha ou estagia durante a semana?",
    options: [
      {
        label: "Sim, preciso encaixar",
        moves: { fewGaps: 2, compactDays: 1, freeDays: 1 },
        leans: "intern",
      },
      { label: "Não", neutral: true },
    ],
  },
  {
    id: "days",
    text: "Prefere ir menos dias ao campus, mesmo com dias mais cheios?",
    options: [
      {
        label: "Sim, quanto menos dias, melhor",
        moves: { freeDays: 2, compactDays: 2, shortRuns: -1 },
        leans: "freeDayHunter",
      },
      {
        label: "Não, prefiro aulas espalhadas",
        moves: { freeDays: -1, shortRuns: 1 },
      },
      { label: "Tanto faz", neutral: true },
    ],
  },
  {
    id: "lunch",
    text: "Almoço é sagrado?",
    options: [
      { label: "Sim, com calma", moves: { freeLunch: 2 }, leans: "lunchLover" },
      { label: "Como no intervalo mesmo", moves: { freeLunch: -1 } },
      { label: "Depende do dia", neutral: true },
    ],
  },
  {
    id: "shift",
    text: "Prefere manhã, tarde ou noite?",
    options: [
      {
        label: "Manhã",
        moves: { preferredShift: 2 },
        leans: "earlyBird",
        shift: "morning",
      },
      {
        label: "Tarde",
        moves: { preferredShift: 2 },
        leans: "afternoonPerson",
        shift: "afternoon",
      },
      {
        label: "Noite",
        moves: { preferredShift: 2 },
        leans: "nightOwl",
        shift: "evening",
      },
      { label: "Tanto faz", moves: { preferredShift: -1 }, neutral: true },
    ],
  },
  {
    id: "professor",
    text: "Você escolhe a turma pelo professor?",
    options: [
      {
        label: "Sim, professor bom vale o horário ruim",
        moves: { professorRating: 2, difficultyBalance: 1 },
        leans: "professorFan",
      },
      { label: "Não, o horário vem primeiro", moves: { professorRating: -1 } },
      { label: "Um pouco dos dois", neutral: true },
    ],
  },
  {
    id: "saturday",
    text: "Aula no sábado, topa?",
    options: [
      {
        label: "De jeito nenhum",
        moves: { noWeekend: 2 },
        leans: "saturdayHater",
      },
      { label: "Se precisar, topo", moves: { noWeekend: -1 }, neutral: true },
    ],
  },
];

/** Where each Criterion starts before the answers; the Student marks the avoided slots later. */
const START: Readonly<Record<CriterionId, Tier>> = Object.fromEntries(
  CRITERION_IDS.map((id) => [
    id,
    id === "avoidedSlots" ? "S" : id === "unlocks" ? "A" : "B",
  ]),
) as Record<CriterionId, Tier>;

const MIN_LEAN = 1;

export interface QuizResult {
  readonly profile: Profile;
  readonly tiers: Readonly<Record<CriterionId, Tier>>;
  readonly shift: Shift | null;
}

/** `answers[i]` is the index of the option picked in `QUESTIONS[i]`. */
export function quizResult(answers: readonly number[]): QuizResult {
  const tiers = { ...START };
  const leans = new Map<ProfileId, number>();
  let shift: Shift | null = null;
  QUESTIONS.forEach((question, i) => {
    const option = question.options[answers[i]];
    if (!option) {
      throw new RangeError(
        `Missing or unknown answer ${answers[i]} for ${question.id}`,
      );
    }
    for (const [id, steps] of Object.entries(option.moves ?? {})) {
      tiers[id as CriterionId] = moveTier(tiers[id as CriterionId], steps);
    }
    if (option.leans)
      leans.set(option.leans, (leans.get(option.leans) ?? 0) + 1);
    shift = option.shift ?? shift;
  });
  const winner = PROFILES.filter(
    (p) => (leans.get(p.id) ?? 0) >= MIN_LEAN,
  ).reduce<Profile | null>(
    (best, p) =>
      best === null || (leans.get(p.id) ?? 0) > (leans.get(best.id) ?? 0)
        ? p
        : best,
    null,
  );
  const profile = winner ?? PROFILES[PROFILES.length - 1];
  return { profile, tiers, shift };
}
