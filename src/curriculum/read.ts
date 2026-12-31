import { titleCase } from "../adapters/unb/offering";
import {
  type Unnumbered,
  identityOf,
  isNumberedCode,
  isOldCode,
  newestUnnumbered,
  numberedDegrees,
  withoutReplacedVersions,
} from "./unnumbered";

export interface CurriculumCourse {
  readonly code: string;
  readonly name: string;
  readonly hours: number;
  /** The Term of the degree where the Curriculum suggests it; null when it has no fixed place. */
  readonly suggestedTerm: number | null;
  readonly mandatory: boolean;
  /** The unit that gives the course, as the catalogue writes it; null when it is not known. */
  readonly unit: string | null;
  readonly prerequisites: readonly (readonly string[])[];
  readonly equivalents: readonly (readonly string[])[];
}

export type CurriculumConfidence = "official" | "hours-match" | "unconfirmed";

/** One version of a degree's Curriculum, as `schemas/curriculum.schema.json` of gradear-dados says. */
export interface Curriculum {
  /** "ENGENHARIA DE SOFTWARE", as the university writes it, in title case. */
  readonly degree: string;
  /** "6360/2": the degree and the version. Not for the screen when `unnumbered` is there. */
  readonly code: string;
  /** What names the version instead of the code, when SIGAA's number is not known (ADR 0066). */
  readonly unnumbered?: Unnumbered;
  /** Whether the mandatory list is confirmed in SIGAA or inferred from a community copy. */
  readonly confidence: CurriculumConfidence;
  /** The year this version came into force, when the data tells. */
  readonly inForceFrom: number | null;
  /** Hours of optional courses the degree asks for, when the data tells. */
  readonly optionalHours: number | null;
  readonly minHoursPerTerm: number | null;
  readonly maxHoursPerTerm: number | null;
  readonly courses: readonly CurriculumCourse[];
}

export const NO_CURRICULA: readonly Curriculum[] = [];

const COURSE_CODE = /^[A-Z]{2,6}\d{3,4}$/;
const CURRICULUM_CODE = /(\d{3,6})\s*\/\s*(\d+)/;
const CONFIDENCES: readonly CurriculumConfidence[] = [
  "official",
  "hours-match",
  "unconfirmed",
];

function confidenceOf(value: unknown): CurriculumConfidence {
  return typeof value === "string" &&
    CONFIDENCES.includes(value as CurriculumConfidence)
    ? (value as CurriculumConfidence)
    : "official";
}

function record(value: unknown): Record<string, unknown> | undefined {
  return typeof value === "object" && value !== null && !Array.isArray(value)
    ? (value as Record<string, unknown>)
    : undefined;
}
function count(value: unknown): number | null {
  return typeof value === "number" && Number.isInteger(value) && value >= 0
    ? value
    : null;
}
/** "2019", 2019 and "2019.1" all say the year 2019. */
function yearOf(value: unknown): number | null {
  const year = /^(\d{4})/.exec(String(value ?? ""))?.[1];
  return year ? Number(year) : null;
}
/** An alternative with a code nobody can read is dropped whole: shortened, it would be wrong. */
function alternatives(value: unknown): string[][] {
  return (Array.isArray(value) ? value : []).flatMap((list) => {
    const readable =
      Array.isArray(list) &&
      list.length > 0 &&
      list.every((code) => typeof code === "string" && COURSE_CODE.test(code));
    return readable ? [list as string[]] : [];
  });
}

function courseOf(value: unknown): CurriculumCourse | null {
  const entry = record(value);
  const code = String(entry?.code ?? "");
  const name = typeof entry?.name === "string" ? entry.name : "";
  const hours = count(entry?.hours);
  if (!entry || !COURSE_CODE.test(code) || !name || !hours) return null;
  const term = count(entry.suggestedTerm);
  return {
    code,
    name: titleCase(name),
    hours,
    suggestedTerm: term && term > 0 ? term : null,
    mandatory: entry.mandatory === true,
    unit: typeof entry.unit === "string" && entry.unit ? entry.unit : null,
    prerequisites: alternatives(entry.prerequisites),
    equivalents: alternatives(entry.equivalents),
  };
}

function curriculumOf(value: unknown): Curriculum | null {
  const entry = record(value);
  const identity = identityOf(String(entry?.code ?? ""), entry?.effectiveFrom);
  const degree = typeof entry?.degree === "string" ? entry.degree : "";
  if (!entry || !identity || !degree) return null;
  // A file with a bad course is refused whole: with fewer courses, "nothing is left" could be a lie.
  const listed = Array.isArray(entry.courses) ? entry.courses : [];
  const courses = listed.map(courseOf);
  if (courses.length === 0 || courses.some((course) => course === null)) {
    return null;
  }
  return {
    degree: titleCase(degree),
    ...identity,
    // Nobody checked a copy without a number against SIGAA, whatever its file says.
    confidence:
      identity.unnumbered && !identity.unnumbered.old
        ? "unconfirmed"
        : confidenceOf(entry.confidence),
    inForceFrom: yearOf(entry.effectiveFrom),
    optionalHours: count(entry.minElectiveHours),
    minHoursPerTerm: count(entry.minHoursPerTerm),
    maxHoursPerTerm: count(entry.maxHoursPerTerm),
    courses: courses as CurriculumCourse[],
  };
}

const isUnnumbered = (
  curriculum: Curriculum,
): curriculum is Curriculum & { unnumbered: Unnumbered } =>
  curriculum.unnumbered !== undefined;

/**
 * The newest version first: the one in force when the file tells, else the highest version. One
 * without a number comes after all that have it, however recent, so it is never the first choice
 * where SIGAA's own is known.
 */
function newest(a: Curriculum, b: Curriculum): number {
  if (isUnnumbered(a) && isUnnumbered(b)) return newestUnnumbered(a, b);
  if (isUnnumbered(a) || isUnnumbered(b)) return isUnnumbered(a) ? 1 : -1;
  const [yearA, yearB] = [a.inForceFrom ?? 0, b.inForceFrom ?? 0];
  return yearB - yearA || versionOf(b.code) - versionOf(a.code);
}
function versionOf(code: string): number {
  return Number(code.split("/")[1]);
}

/** Each item of the file with the Curriculum it gives, null when it is not one. */
function itemsOf(data: unknown) {
  const list = record(data)?.curricula;
  return (Array.isArray(list) ? list : []).map((item) => ({
    entry: record(item),
    curriculum: curriculumOf(item),
  }));
}

/**
 * Reads what `scripts/fetch-data.mts` put in curricula.json. What is not a Curriculum is left
 * out, and no file at all gives an empty list, which the screen tells apart from "not loaded".
 */
export function readCurricula(data: unknown): Curriculum[] {
  return withoutReplacedVersions(
    itemsOf(data).flatMap(({ curriculum }) => curriculum ?? []),
  ).sort((a, b) => a.degree.localeCompare(b.degree, "pt-BR") || newest(a, b));
}

/** The degrees, each with its versions, the one in force first. */
export function degreesOf(
  curricula: readonly Curriculum[],
): { name: string; versions: Curriculum[] }[] {
  const byName = new Map<string, Curriculum[]>();
  for (const curriculum of curricula) {
    byName.set(curriculum.degree, [
      ...(byName.get(curriculum.degree) ?? []),
      curriculum,
    ]);
  }
  return [...byName]
    .map(([name, versions]) => ({ name, versions: versions.sort(newest) }))
    .sort((a, b) => a.name.localeCompare(b.name, "pt-BR"));
}

/** "6360/2 - 2019.1" in the transcript is the Curriculum "6360/2"; anything else is unknown. */
export function curriculumCodeIn(text: string | undefined): string | undefined {
  const found = text && CURRICULUM_CODE.exec(text);
  return found ? `${found[1]}/${found[2]}` : undefined;
}

export function findCurriculum(
  curricula: readonly Curriculum[],
  code: string | null | undefined,
): Curriculum | undefined {
  return code
    ? curricula.find((curriculum) => curriculum.code === code)
    : undefined;
}

/**
 * The curricula the file has but this reader refused, so the screen can say so: by the code when it
 * is one the student knows, else by the degree and the term. An old version of a degree that has
 * one with a number would be left out anyway, so it is no refusal.
 */
export function refusedIn(data: unknown): string[] {
  const items = itemsOf(data);
  const numbered = numberedDegrees(
    items.flatMap(({ curriculum }) => curriculum ?? []),
  );
  return items.flatMap(({ entry, curriculum }) => {
    if (typeof entry?.code !== "string" || curriculum) return [];
    const { code, effectiveFrom } = entry;
    if (isNumberedCode(code)) return [code];
    const degree =
      typeof entry.degree === "string" ? titleCase(entry.degree) : "";
    if (isOldCode(code) && numbered.has(degree)) return [];
    const term = identityOf(code, effectiveFrom)?.unnumbered?.term;
    return [[degree || "sem nome", term].filter(Boolean).join(" ")];
  });
}
