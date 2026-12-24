import { normalizeName } from "../../questionnaire/eligible.ts";

export interface PassRateRow {
  readonly course: string;
  /** Null for course-wide official figures. */
  readonly professor: string | null;
  readonly students: number;
  readonly passed: number;
  /** Withdrawals inside `students`. Absent when the source does not count them. */
  readonly withdrawn?: number;
  /** Required for provisional figures. */
  readonly usualSeats?: number;
  readonly provisional: boolean;
  readonly source?: string;
}

export interface PassRatesFile {
  readonly schemaVersion: 1;
  readonly collectedAt: string;
  readonly rates: readonly PassRateRow[];
}

export interface PassRate {
  readonly rate: number;
  readonly students: number;
  readonly passed: number;
  readonly withdrawn?: number;
  readonly provisional: boolean;
  readonly source?: string;
}

export interface PassRates {
  readonly of: (course: string, professor: string) => PassRate | undefined;
  readonly ofCourse: (course: string) => PassRate | undefined;
}

function rowsOf(input: unknown): readonly unknown[] {
  const file = input as Partial<PassRatesFile> | null;
  return file?.schemaVersion === 1 &&
    typeof file.collectedAt === "string" &&
    file.collectedAt.trim() &&
    Array.isArray(file.rates)
    ? file.rates
    : [];
}

/** Absent, or a count that fits beside those who passed. */
export function isWithdrawn(
  withdrawn: unknown,
  students: number,
  passed: number,
): withdrawn is number | undefined {
  return (
    withdrawn === undefined ||
    (Number.isSafeInteger(withdrawn) &&
      Number(withdrawn) >= 0 &&
      Number(withdrawn) <= students - passed)
  );
}

function isPublishable(input: unknown): input is PassRateRow {
  const row = input as Partial<PassRateRow> | null;
  if (typeof row?.course !== "string" || !row.course.trim()) return false;
  const { students, passed, professor, provisional, usualSeats, source } = row;
  if (
    typeof students !== "number" ||
    !Number.isSafeInteger(students) ||
    students < 1 ||
    typeof passed !== "number" ||
    !Number.isSafeInteger(passed) ||
    passed < 0 ||
    passed > students
  )
    return false;
  if (!isWithdrawn(row.withdrawn, students, passed)) return false;
  if (source !== undefined && typeof source !== "string") return false;
  if (professor === null) return provisional === false;
  if (typeof professor !== "string" || !normalizeName(professor)) return false;
  if (provisional === false) return true;
  return (
    provisional === true &&
    students >= 5 &&
    typeof usualSeats === "number" &&
    Number.isFinite(usualSeats) &&
    usualSeats > 0 &&
    students >= 0.2 * usualSeats
  );
}

function pair(course: string, professor: string) {
  return JSON.stringify([course, normalizeName(professor)]);
}

export function readPassRates(file: unknown): PassRates {
  const courses = new Map<string, PassRate>();
  const professors = new Map<string, PassRate>();
  for (const row of rowsOf(file)) {
    if (!isPublishable(row)) continue;
    const { course, professor, provisional, source } = row;
    const { students, passed, withdrawn } = row;
    const rate = {
      rate: passed / students,
      students,
      passed,
      ...(withdrawn !== undefined && { withdrawn }),
      provisional,
      ...(source && { source }),
    };
    if (professor === null) {
      courses.set(course, rate);
      continue;
    }
    const key = pair(course, professor);
    if (!provisional || !professors.has(key)) professors.set(key, rate);
  }
  return {
    of: (course, professor) => professors.get(pair(course, professor)),
    ofCourse: (course) => courses.get(course),
  };
}

function credit(source?: string) {
  const label = source?.trim();
  if (!label) return "UnB";
  return /^UnB\b/.test(label) ? label : `UnB · ${label}`;
}

/** Just below 60% it keeps one decimal place: that course is hard, and one at 60% is not (ADR 0054). */
function percent(rate: number) {
  const rounded = Math.round(rate * 100);
  if (rate >= 0.6 || rounded < 60) return `${rounded}%`;
  const below = Math.min(rate * 100, 59.9);
  return `${below.toLocaleString("pt-BR", { maximumFractionDigits: 1 })}%`;
}

/** With withdrawals the source counts enrollments: who repeats the course is there again. */
function sample({ students, passed, withdrawn }: PassRate) {
  if (withdrawn !== undefined) {
    const withdrawals = withdrawn === 1 ? "trancamento" : "trancamentos";
    return `${passed} de ${students} matrículas, incluindo ${withdrawn} ${withdrawals}`;
  }
  return students === 1 ? "1 aluno" : `${students} alunos`;
}

export function describePassRate(rate: PassRate): string {
  const approval = `Aprovação ${percent(rate.rate)}`;
  return rate.provisional
    ? `${approval} · provisório · ${sample(rate)}`
    : `${approval} · ${sample(rate)} · oficial · ${credit(rate.source)}`;
}

export function describeCoursePassRate(rate: PassRate): string {
  return `Aprovação na disciplina: ${percent(rate.rate)} · ${sample(rate)} · oficial · ${credit(rate.source)}`;
}
