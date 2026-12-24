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
  /** Codes the transcript counts as taken, fulfilled ones included; null when none was read. */
  readonly completed: ReadonlySet<string> | null;
  /** Those passed directly; the catalogue counts one step from these only. Defaults to all. */
  readonly direct?: ReadonlySet<string> | null;
}

/**
 * The candidates of the search with the accepted alternatives (ADR 0031). Only what the student
 * accepted enters, and only if it can be taken: one course, with sections this term, whose
 * prerequisites the transcript meets. It counts as the wanted courses that list it, and brings
 * the credits of the course actually taken; the engine does the rest, so a course and its
 * alternative never share a schedule. A pinned section wins: nothing that counts as a pinned
 * course enters, and what a pinned alternative counts as leaves. A course whose alternative was already passed counts as passed: it leaves
 * the candidates and the required courses.
 */
export function candidatesWith(
  base: readonly Candidate[],
  accepted: readonly string[],
  context: AcceptContext,
): { candidates: Candidate[]; required: string[] } {
  const { wanted, pinned, completed, offering } = context;
  const passed = completed
    ? passedWithEquivalents(context.direct ?? completed, context.catalog)
    : new Set<string>();
  const stands = (code: string) =>
    (completed?.has(code) ?? false) || passed.has(code);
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
          alternativesFor(code, {
            ...context,
            wanted: open,
            direct: context.direct,
          }).alternatives,
      )
      .find((found) => found.key === key);
    // Being in the address is the confirmation of unknown prerequisites.
    const allowed = alternative?.canAccept || alternative?.needsConfirmation;
    if (!alternative || !allowed || alternative.courses.length !== 1) continue;
    const counts = alternative.countsFor.filter((code) => open.includes(code));
    if (counts.length === 0) continue;
    const [{ code }] = alternative.courses;
    const taken = offering.courses.find((course) => course.code === code);
    if (!taken) continue;
    const same = candidates.find((candidate) => candidate.code === code);
    // Already wanted itself, so it stays; the pinned course must still never meet it.
    if (!same && counts.some((each) => each in pinned)) continue;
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
  const held = new Map(
    candidates
      .filter(
        ({ code, fulfils }) =>
          code in pinned && fulfils?.some((other) => other !== code),
      )
      .flatMap(({ code, fulfils }) =>
        (fulfils ?? [code]).map((c) => [c, code]),
      ),
  );
  return {
    candidates: candidates.filter(({ code, fulfils }) =>
      (fulfils ?? [code]).every((c) => (held.get(c) ?? code) === code),
    ),
    required: context.required.filter((code) => !stands(code)),
  };
}
