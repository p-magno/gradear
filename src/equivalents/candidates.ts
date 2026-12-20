import type { Candidate } from "../engine/generate";
import {
  type World,
  alternativesFor,
  passedWithEquivalents,
} from "./alternatives";

export interface AcceptContext extends World {
  /** The courses the student wants, offered this term or not. */
  readonly wanted: readonly string[];
  readonly required: readonly string[];
  /** By course, the section pinned. */
  readonly pinned: Readonly<Record<string, string>>;
  /** Codes in the transcript, or null when none was read. */
  readonly completed: ReadonlySet<string> | null;
}

/**
 * The candidates of the search with the accepted alternatives (ADR 0031). Only what the student
 * accepted enters, and only if it can be taken: one course, with sections this term, whose
 * prerequisites the transcript meets. It counts as the wanted courses that list it, and brings
 * the credits of the course actually taken; the engine does the rest, so a course and its
 * alternative never share a schedule. A pinned section wins: nothing that counts as a pinned
 * course enters. A course whose alternative was already passed counts as passed: it leaves
 * the candidates and the required courses.
 */
export function candidatesWith(
  base: readonly Candidate[],
  accepted: readonly string[],
  context: AcceptContext,
): { candidates: Candidate[]; required: string[] } {
  const { wanted, pinned, completed, offering } = context;
  const passed = completed
    ? passedWithEquivalents(completed, context.catalog)
    : new Set<string>();
  const stands = (code: string) => !completed?.has(code) && passed.has(code);
  const candidates = base
    .filter(({ code }) => !stands(code))
    .map((candidate) => ({ ...candidate }));
  const open = wanted.filter((code) => !stands(code));
  const seen = new Set<string>();
  for (const key of accepted) {
    if (seen.has(key)) continue;
    seen.add(key);
    const alternative = open
      .flatMap(
        (code) =>
          alternativesFor(code, { ...context, wanted: open }).alternatives,
      )
      .find((found) => found.key === key);
    if (!alternative?.canAccept || alternative.courses.length !== 1) continue;
    const counts = alternative.countsFor.filter((code) => open.includes(code));
    if (counts.length === 0 || counts.some((code) => code in pinned)) continue;
    const [{ code }] = alternative.courses;
    const taken = offering.courses.find((course) => course.code === code);
    if (!taken) continue;
    const same = candidates.find((candidate) => candidate.code === code);
    if (same) {
      const own = same.fulfils ?? [code];
      same.fulfils = [...own, ...counts.filter((c) => !own.includes(c))];
    } else {
      candidates.push({
        code,
        credits: taken.credits,
        sections: taken.sections,
        fulfils: counts,
      });
    }
  }
  return {
    candidates,
    required: context.required.filter((code) => !stands(code)),
  };
}
