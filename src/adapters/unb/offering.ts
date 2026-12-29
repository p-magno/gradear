import type { Candidate } from "../../engine/generate";
import type { Period, Section } from "../../engine/section";
import { parseMeetingTimes } from "./meeting-time";

/** The file `gradear-dados` publishes; its JSON Schema is checked there, in CI (ADR 0016). */
interface OfferingFile {
  readonly schemaVersion: 1;
  readonly university: "unb";
  readonly term: string;
  readonly collectedAt: string;
  readonly courses: readonly {
    readonly code: string;
    readonly name: string;
    readonly hours: number | null;
    readonly sections: readonly (Pick<
      Section,
      "id" | "professors" | "campus" | "room" | "seats"
    > & {
      readonly meetingTimes: string;
      /** Only when the section runs part of the term (data contract C007, optional). */
      readonly period?: unknown;
    })[];
  }[];
}

export interface OfferedCourse extends Candidate {
  readonly name: string;
}

export interface Offering {
  readonly term: string;
  readonly collectedAt: string;
  readonly courses: readonly OfferedCourse[];
  /** What was published but cannot be placed in a Schedule, in Portuguese. */
  readonly skipped: readonly string[];
  /** The same Sections by the code of the Course: they exist, without a time or without hours. */
  readonly unplaced: Readonly<Record<string, readonly string[]>>;
}

/** UnB counts one credit for each 15 hours of workload. */
const HOURS_PER_CREDIT = 15;
const SMALL_WORDS = new Set(
  "a à às ao aos as o os e de da do das dos em na no nas nos para por com".split(
    " ",
  ),
);
const ROMAN = /^[ivx]+$/;

function isOffering(json: unknown): json is OfferingFile {
  const file = json as Partial<OfferingFile> | null;
  return (
    file?.schemaVersion === 1 &&
    file.university === "unb" &&
    Array.isArray(file.courses)
  );
}

function isDay(text: unknown): text is string {
  if (typeof text !== "string" || !/^\d{4}-\d{2}-\d{2}$/.test(text)) {
    return false;
  }
  const day = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(day.getTime()) && day.toISOString().startsWith(text);
}

/** A period the engine can trust, or nothing: a bad one must not hide a section. */
function readPeriod(raw: unknown): Period | undefined {
  const { start, end } = (raw ?? {}) as Partial<Record<keyof Period, unknown>>;
  return isDay(start) && isDay(end) && start <= end
    ? { start, end }
    : undefined;
}

/** SIGAA shouts the names: "ESTRUTURAS DE DADOS 1". */
export function titleCase(name: string): string {
  return name
    .toLowerCase()
    .split(" ")
    .map((word, i) => {
      if (ROMAN.test(word)) return word.toUpperCase();
      if (i > 0 && SMALL_WORDS.has(word)) return word;
      return word.charAt(0).toUpperCase() + word.slice(1);
    })
    .join(" ");
}

export function readOffering(json: unknown): Offering {
  if (!isOffering(json)) {
    throw new Error("This is not a UnB offering file of version 1");
  }
  const skipped: string[] = [];
  const unplaced: Record<string, string[]> = {};
  const courses = json.courses.flatMap(({ code, name, hours, sections }) => {
    if (hours === null) {
      skipped.push(`${code}: carga horária desconhecida`);
      unplaced[code] = sections.map(({ id }) => id);
      return [];
    }
    const placed = sections.flatMap(({ meetingTimes, period, ...section }) => {
      if (meetingTimes === "") {
        skipped.push(`${code} turma ${section.id}: sem horário publicado`);
        (unplaced[code] ??= []).push(section.id);
        return [];
      }
      const dates = readPeriod(period);
      return [
        {
          ...section,
          course: code,
          ...parseMeetingTimes(meetingTimes),
          ...(dates && { period: dates }),
        },
      ];
    });
    if (placed.length === 0) return [];
    return [
      {
        code,
        name: titleCase(name),
        credits: hours / HOURS_PER_CREDIT,
        sections: placed,
      },
    ];
  });
  return {
    term: json.term,
    collectedAt: json.collectedAt,
    courses,
    skipped,
    unplaced,
  };
}
