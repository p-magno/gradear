import type { Context } from "../../criteria/criteria";

/** The files `gradear-dados` publishes, one per Review source (ADR 0010). */
interface ReviewsFile {
  readonly schemaVersion: 1;
  readonly source: keyof typeof SOURCE_NAMES;
  readonly collectedAt: string;
  /** Every value goes from 0 to 1, and is null when the reviews are too few to show. */
  readonly reviews: readonly {
    readonly course: string;
    readonly professor: string;
    readonly count: number;
    readonly teaching: number | null;
    readonly recommend: number | null;
    readonly difficulty: number | null;
    /** Month of the newest review, "2026-03", when the source tells it. */
    readonly latest?: string;
    readonly traits?: Traits;
  }[];
}

/** How the Course is run: `yes` answers say it, `of` the ones that tell. */
export type Traits = Readonly<
  Partial<Record<TraitId, { readonly yes: number; readonly of: number }>>
>;

export const TRAIT_IDS = [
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

const SOURCE_NAMES = {
  undb: "UnDb",
  spreadsheet: "Planilha @UnBGeral",
  groups: "Grupos de WhatsApp",
} as const;

/** What one source says of a Professor in a Course. */
export interface Review {
  readonly source: string;
  readonly count: number;
  readonly teaching: number | null;
  readonly recommend: number | null;
  readonly latest?: string;
  readonly traits?: Traits;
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
}

export interface Reviews extends Pick<Context, "ratings" | "difficulty"> {
  readonly opinions: (course: string, professor: string) => readonly Opinion[];
  readonly of: (course: string, professor: string) => readonly Review[];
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
  const shown = new Map<string, Review[]>();
  for (const file of files) {
    if (!isReviews(file)) {
      throw new Error("This is not a reviews file of version 1");
    }
    const source = SOURCE_NAMES[file.source];
    for (const { course, professor, difficulty, ...review } of file.reviews) {
      const { count, teaching, recommend } = review;
      if (count === 0) continue;
      const key = `${course}|${professor}`;
      shown.set(key, [...(shown.get(key) ?? []), { source, ...review }]);
      if (teaching !== null && recommend !== null) {
        professors.add(professor, (teaching + recommend) / 2, count);
      }
      if (difficulty !== null) courses.add(course, difficulty, count);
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
    opinions: (course, professor) =>
      lines.filter(
        (line) => line.course === course && line.professor === professor,
      ),
    of: (course, professor) => shown.get(`${course}|${professor}`) ?? [],
  };
}
