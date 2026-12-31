import {
  ASPECT_IDS,
  type AspectId,
  type Opinion,
  type Review,
  type Reviews,
  type TraitId,
  TRAIT_IDS,
} from "../../adapters/unb/reviews";
import { plural } from "../../text/format";

/** Below this, a single opinion moves the mean too much. */
export const ENOUGH_REVIEWS = 5;

/** What all the sources together say of a Professor in a Course (ADR 0043). */
export interface Summary {
  /** Answers over all the sources. */
  readonly people: number;
  /** Of those, the ones behind the rating: a source with too few answers has no mean. */
  readonly rated: number;
  /** From 0 to 1; null when no source has enough answers to publish it. */
  readonly teaching: number | null;
  readonly recommend: number | null;
  /** Month of the newest answer, "2026-03". */
  readonly latest: string | null;
  /** Of the answers, the ones given on the open page, with no transcript (ADR 0055). */
  readonly withoutTranscript: number;
}

type Told = "teaching" | "recommend";

/** The answers behind one number of a source; none when it publishes no mean. */
function answers(review: Review, field: Told): number {
  if (review[field] === null) return 0;
  return review.counts?.[field] ?? review.count;
}

export function summaryOf(known: readonly Review[]): Summary {
  const mean = (field: Told) => {
    let total = 0;
    let people = 0;
    for (const review of known) {
      const told = answers(review, field);
      if (told === 0) continue;
      total += (review[field] as number) * told;
      people += told;
    }
    return people === 0 ? null : total / people;
  };
  const months = known.flatMap(({ latest }) => (latest ? [latest] : []));
  return {
    people: known.reduce((sum, { count }) => sum + count, 0),
    // Within a source the two numbers come from the same people; between sources they do not.
    rated: known.reduce(
      (sum, review) =>
        sum +
        Math.max(answers(review, "teaching"), answers(review, "recommend")),
      0,
    ),
    teaching: mean("teaching"),
    recommend: mean("recommend"),
    latest: months.sort((a, b) => a.localeCompare(b)).at(-1) ?? null,
    withoutTranscript: known.reduce(
      (sum, { withoutTranscript = 0 }) => sum + withoutTranscript,
      0,
    ),
  };
}

/** "2,3 de 5" */
export function outOfFive(value: number): string {
  return `${(value * 5).toLocaleString("pt-BR", { maximumFractionDigits: 1 })} de 5`;
}

/** What stands behind the rating, in words: "27% recomendam · 11 avaliações". */
export function describeSummary({
  people,
  rated,
  teaching,
  recommend,
  withoutTranscript,
}: Summary): string {
  const open = withoutTranscript > 0 && `${withoutTranscript} sem histórico`;
  // The minimum is of each source: three answers of three sources still give no rating.
  const told =
    teaching === null && recommend === null
      ? [
          plural(people, "avaliação", "avaliações"),
          "a nota exige 3 da mesma fonte",
        ]
      : [
          recommend !== null && `${Math.round(recommend * 100)}% recomendam`,
          `${plural(rated, "avaliação", "avaliações")}${rated < ENOUGH_REVIEWS ? ", ainda poucas" : ""}`,
        ];
  return [...told, open].filter(Boolean).join(" · ");
}

/** Reviews to count, with neither a rating nor a sentence to read. */
export function countedOnly(people: number): string {
  // A space that does not break: in the narrow cells of a phone the number would end a line alone.
  const count = plural(people, "avaliação", "avaliações").replace(
    " ",
    "\u00a0",
  );
  return `${count}, ainda sem nota`;
}

export interface Habit {
  readonly id: TraitId;
  readonly label: string;
  /** How many said so, how many said it is not so, and of how many. */
  readonly yes: number;
  readonly no: number;
  readonly of: number;
  /** The answers in between, in words: "4 às vezes". */
  readonly between: string;
}

const HABITS: Record<TraitId, string> = {
  fairExams: "Prova cobra o que foi dado",
  classEnd: "Aula termina no horário",
  attendance: "Cobra chamada",
  tutor: "Tem monitoria",
  material: "O material basta",
  oldExams: "Usa provas antigas",
  exerciseLists: "Tem listas de exercícios",
  extraPoints: "Dá ponto extra",
  project: "Tem trabalho ou projeto",
  seminar: "Tem seminário",
};

/** What the class is like, every source added up. */
export function habitsOf(known: readonly Review[]): Habit[] {
  return TRAIT_IDS.flatMap((id) => {
    let [yes, no, partly, early, late] = [0, 0, 0, 0, 0];
    for (const { traits } of known) {
      const value = traits?.[id];
      if (!value) continue;
      if ("of" in value) {
        yes += value.yes;
        no += value.of - value.yes;
      } else if ("onTime" in value) {
        yes += value.onTime;
        early += value.early;
        late += value.late;
      } else {
        yes += value.yes;
        partly += value.partly;
        no += value.no;
      }
    }
    const of = yes + no + partly + early + late;
    if (of === 0) return [];
    const between = [
      partly > 0 &&
        `${partly} ${id === "attendance" ? "às vezes" : "em parte"}`,
      early > 0 && `${early} antes`,
      late > 0 && `${late} depois`,
    ];
    return [
      {
        id,
        label: HABITS[id],
        yes,
        no,
        of,
        between: between.filter(Boolean).join(" · "),
      },
    ];
  });
}

export const ASPECT_LABELS: Record<AspectId, string> = {
  teaching: "Aulas",
  grading: "Provas e menção",
  schedule: "Horário",
  attendance: "Chamada",
  workload: "Carga de trabalho",
  material: "Material",
  tutor: "Monitoria",
  conduct: "Conduta",
  recommendation: "Recomendação",
  general: "Geral",
};

/** The one more people back first; among equals, in the order of the aspects. */
export function byWeight(opinions: readonly Opinion[]): Opinion[] {
  return [...opinions].sort(
    (a, b) =>
      b.count - a.count ||
      ASPECT_IDS.indexOf(a.aspect) - ASPECT_IDS.indexOf(b.aspect) ||
      b.latest.localeCompare(a.latest),
  );
}

/**
 * At most two sentences to read at a glance. When students disagree, one of each side: showing
 * only the praise or only the complaint would be unfair to the Professor.
 */
export function glance(opinions: readonly Opinion[]): Opinion[] {
  const sorted = byWeight(opinions);
  const good = sorted.find(({ stance }) => stance === "positive");
  const bad = sorted.find(({ stance }) => stance === "negative");
  if (good && bad) return byWeight([good, bad]);
  return sorted.slice(0, 2);
}

/** The habits most students agree on, short enough for a card. */
export function clearHabits(known: readonly Review[]): string[] {
  return habitsOf(known).flatMap(({ id, label, yes, no, of }) => {
    if (of < 3) return [];
    if (yes / of >= 0.6) return [label];
    return id === "attendance" && no / of >= 0.8 ? ["Não cobra chamada"] : [];
  });
}

/** For a cell of a table: "didática 4,1 de 5", or why there is no number. */
export function shortTold(
  { of, opinions, ratings }: Reviews,
  course: string,
  professor: string,
): string {
  const { teaching, recommend, people } = summaryOf(of(course, professor));
  if (teaching !== null) return `didática ${outOfFive(teaching)}`;
  const read = opinions(course, professor).length > 0;
  // The recommendation alone is a rating too: in no pair of 2027.1, and with no words chosen yet.
  if (!read && people > 0 && recommend === null) return countedOnly(people);
  if (read || people > 0) return "há comentários, sem nota";
  const elsewhere = ratings.get(professor);
  return elsewhere
    ? `nota ${Math.round(elsewhere.value * 100)}% em outras disciplinas`
    : "sem avaliação";
}
