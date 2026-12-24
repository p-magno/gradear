/** The class an answer is about; `name` is the one of the course. */
export interface Subject {
  readonly course: string;
  readonly professor: string;
  readonly term: string;
  readonly name: string;
}

export interface Invitation extends Subject {
  readonly status: "approved" | "failed" | "enrolled";
  readonly mention?: string;
}

export interface Taken {
  readonly code: string;
  readonly term: string;
  readonly status: Invitation["status"] | "withdrawn" | "waived" | "credited";
  readonly professors: readonly string[];
  readonly mention?: string;
  readonly name: string;
}

export interface Asked {
  readonly never: boolean;
  readonly snoozed: readonly string[];
  readonly answered: readonly string[];
}

export function normalizeName(name: string): string {
  return name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .toUpperCase()
    .replace(/\s+/g, " ")
    .trim();
}

/** One answer for each of these on a device, whatever the term (ADR 0035). */
export function pairOf({
  course,
  professor,
}: Pick<Subject, "course" | "professor">): string {
  return `${course}|${normalizeName(professor)}`;
}

export function currentTerm(today: Date): string {
  return `${today.getUTCFullYear()}.${today.getUTCMonth() < 7 ? 1 : 2}`;
}

function order(term: string) {
  const [year, half] = term.split(".");
  return Number(year) * 2 + Number(half);
}

export function isRecent(term: string, today: Date): boolean {
  if (!/^\d{4}\.[12]$/.test(term)) return false;
  const age = order(currentTerm(today)) - order(term);
  return age >= 0 && age <= 4;
}

function eligible(
  status: Taken["status"],
  term: string,
  today: Date,
  termEnd: (term: string) => Date | null,
): status is Invitation["status"] {
  if (!isRecent(term, today)) return false;
  if (status !== "enrolled")
    return status === "approved" || status === "failed";
  const end = termEnd(term);
  return end !== null && end <= today;
}

export function invitations(
  taken: readonly Taken[],
  reviewCount: (course: string, professor: string) => number,
  asked: Asked,
  today: Date,
  termEnd: (term: string) => Date | null,
): Invitation[] {
  if (asked.never) return [];
  const pairs = new Map<string, Invitation>();
  for (const {
    code: course,
    term,
    status,
    professors,
    mention,
    name,
  } of taken) {
    if (!eligible(status, term, today, termEnd)) continue;
    for (const professor of professors) {
      const key = pairOf({ course, professor });
      const previous = pairs.get(key);
      if (
        !professor.trim() ||
        (previous && order(previous.term) >= order(term)) ||
        asked.answered.includes(key) ||
        reviewCount(course, professor) >= 3
      )
        continue;
      pairs.set(key, { course, professor, term, status, mention, name });
    }
  }
  const hasNew = [...pairs.keys()].some((key) => !asked.snoozed.includes(key));
  return hasNew ? [...pairs.values()] : [];
}
