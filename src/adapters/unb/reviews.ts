import type { Context } from "../../criteria/criteria";
import { normalizeName } from "../../questionnaire/eligible.ts";

/** The files `gradear-dados` publishes, one per Review source (ADR 0010). */
interface ReviewsFile {
  readonly schemaVersion: 1;
  readonly source: SourceId;
  readonly collectedAt: string;
  /** Every value goes from 0 to 1, and is null when the reviews are too few to show. */
  readonly reviews: readonly {
    readonly course: string;
    readonly professor: string;
    readonly count: number;
    /** Groups and questionnaire: the people behind each number; `count` is the biggest of them. */
    readonly counts?: Counts;
    /** Questionnaire: how many of the answers came from the open page (ADR 0055). */
    readonly withoutTranscript?: number;
    readonly teaching: number | null;
    readonly recommend: number | null;
    readonly difficulty: number | null;
    /** Month of the newest review, "2026-03", when the source tells it. */
    readonly latest?: string;
    readonly traits?: Traits;
  }[];
}

export type Counts = Readonly<
  Record<"teaching" | "recommend" | "difficulty", number>
>;

/**
 * The rating one source gives a Professor: the mean of what it tells, each number weighed by its
 * people, and as heavy as the larger of the two.
 */
function ratingOf(
  numbers: readonly (readonly [value: number | null, people: number])[],
) {
  let total = 0;
  let people = 0;
  let weight = 0;
  for (const [value, count] of numbers) {
    if (value === null || count === 0) continue;
    total += value * count;
    people += count;
    weight = Math.max(weight, count);
  }
  return people === 0 ? null : { value: total / people, weight };
}

export type BinaryTrait = { readonly yes: number; readonly of: number };
export type ThreeWayTrait = {
  readonly yes: number;
  readonly partly: number;
  readonly no: number;
};
export type ClassEndTrait = {
  readonly onTime: number;
  readonly early: number;
  readonly late: number;
};
export type Trait = BinaryTrait | ThreeWayTrait | ClassEndTrait;
export type Traits = Readonly<Partial<Record<TraitId, Trait>>>;

export const TRAIT_IDS = [
  "fairExams",
  "classEnd",
  "attendance",
  "tutor",
  "material",
  "oldExams",
  "exerciseLists",
  "extraPoints",
  "project",
  "seminar",
] as const;
export type TraitId = (typeof TRAIT_IDS)[number];

/** Its means and comments are shown with its name, a link and the count (ADR 0047). */
export const AVALIAUNB = "AvaliaUnB";
export const AVALIAUNB_URL = "https://avaliaunb.com.br";

const SOURCE_NAMES = {
  undb: "UnDb",
  avaliaunb: AVALIAUNB,
  spreadsheet: "Planilha @UnBGeral",
  questionnaire: "Questionário do Gradear",
  groups: "Grupos de WhatsApp",
} as const;

export type SourceId = keyof typeof SOURCE_NAMES;

/** What one source says of a Professor in a Course. */
export interface Review {
  readonly source: string;
  readonly count: number;
  readonly teaching: number | null;
  readonly recommend: number | null;
  readonly latest?: string;
  readonly traits?: Traits;
  /** Groups and questionnaire: the people behind each number, and the difficulty they told. */
  readonly counts?: Counts;
  readonly difficulty?: number | null;
  /** Questionnaire: how many of the answers came from the open page (ADR 0055). */
  readonly withoutTranscript?: number;
}

/** What an opinion sentence is about, in the order the screen shows. */
export const ASPECT_IDS = [
  "teaching",
  "grading",
  "schedule",
  "attendance",
  "workload",
  "material",
  "tutor",
  "conduct",
  "recommendation",
  "general",
] as const;
export type AspectId = (typeof ASPECT_IDS)[number];

/** In the order the screen shows the sides of one aspect. */
export const STANCES = ["positive", "negative", "neutral"] as const;
export type Stance = (typeof STANCES)[number];

export interface Opinion {
  readonly course: string;
  readonly professor: string;
  readonly aspect: AspectId;
  readonly stance: Stance;
  readonly text: string;
  /** How many people or answers back it. */
  readonly count: number;
  /** Month of the newest one, "2026-03". */
  readonly latest: string;
  /** Only when the comment came from a public site, which is credited beside it. */
  readonly source?: "avaliaunb";
}

export interface Reviews extends Pick<Context, "ratings" | "difficulty"> {
  readonly count: (course: string, professor: string) => number;
  readonly opinions: (course: string, professor: string) => readonly Opinion[];
  readonly of: (course: string, professor: string) => readonly Review[];
  /** Whoever has a review or a sentence, in any course. */
  readonly known: ReadonlySet<string>;
  /** The day each source was last read, "2026-12-27". */
  readonly readings: ReadonlyMap<SourceId, string>;
}

function isReviews(json: unknown): json is ReviewsFile {
  const file = json as Partial<ReviewsFile> | null;
  return (
    file?.schemaVersion === 1 &&
    file.source !== undefined &&
    file.source in SOURCE_NAMES &&
    Array.isArray(file.reviews)
  );
}

/** A mean that can grow one value at a time, each with its weight. */
class WeightedMeans {
  private readonly sums = new Map<string, { total: number; weight: number }>();

  add(key: string, value: number, weight: number) {
    const { total, weight: before } = this.sums.get(key) ?? {
      total: 0,
      weight: 0,
    };
    this.sums.set(key, {
      total: total + value * weight,
      weight: before + weight,
    });
  }

  entries() {
    return [...this.sums].map(
      ([key, { total, weight }]) => [key, total / weight, weight] as const,
    );
  }
}

export function readReviews(
  files: readonly unknown[],
  lines: readonly Opinion[] = [],
): Reviews {
  const professors = new WeightedMeans();
  const courses = new WeightedMeans();
  const totals = new Map<string, number>();
  const shown = new Map<string, Review[]>();
  const told = new Map<string, Opinion[]>();
  const known = new Set<string>();
  const readings = new Map<SourceId, string>();
  for (const line of lines) {
    known.add(line.professor);
    const key = `${line.course}|${line.professor}`;
    told.set(key, [...(told.get(key) ?? []), line]);
  }
  for (const file of files) {
    if (!isReviews(file)) {
      throw new Error("This is not a reviews file of version 1");
    }
    const source = SOURCE_NAMES[file.source];
    // A round with no permission to read the groups leaves them empty, with the day of the round.
    if (file.source !== "groups" || file.reviews.length > 0) {
      readings.set(file.source, file.collectedAt);
    }
    for (const {
      course,
      professor,
      difficulty,
      counts,
      ...review
    } of file.reviews) {
      const { count, teaching, recommend } = review;
      if (count === 0 && Object.keys(review.traits ?? {}).length === 0) {
        continue;
      }
      known.add(professor);
      const key = `${course}|${professor}`;
      const pair = `${course}|${normalizeName(professor)}`;
      totals.set(pair, (totals.get(pair) ?? 0) + count);
      shown.set(key, [
        ...(shown.get(key) ?? []),
        { source, ...review, ...(counts && { counts, difficulty }) },
      ]);
      const rating = ratingOf([
        [teaching, counts?.teaching ?? count],
        [recommend, counts?.recommend ?? count],
      ]);
      if (rating) professors.add(professor, rating.value, rating.weight);
      const told = counts?.difficulty ?? count;
      if (difficulty !== null && told > 0) {
        courses.add(course, difficulty, told);
      }
    }
  }
  return {
    ratings: new Map(
      professors
        .entries()
        .map(([name, value, reviews]) => [name, { value, reviews }]),
    ),
    difficulty: new Map(
      courses.entries().map(([course, value]) => [course, value]),
    ),
    count: (course, professor) =>
      totals.get(`${course}|${normalizeName(professor)}`) ?? 0,
    opinions: (course, professor) => told.get(`${course}|${professor}`) ?? [],
    of: (course, professor) => shown.get(`${course}|${professor}`) ?? [],
    known,
    readings,
  };
}
