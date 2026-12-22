import type { Alternatives, CatalogCourse } from "../adapters/unb/catalog";

/**
 * What is known of a course, by its code: enough to tell whether another one stands for it. The
 * name comes as `normalizeName` writes it, since the sources do not agree on the accents.
 */
export type Find = (
  code: string,
) => Pick<CatalogCourse, "name" | "equivalents"> | undefined;

/**
 * What was passed, plus the codes asked for that the student has under another one: an equivalent,
 * in either direction, or a course of the same name, as when `FGA0172` became `FGA0313` (ADR
 * 0041). An equivalent counts from `direct` only, what was actually taken (ADR 0031).
 */
export function withRenamed(
  asked: NonNullable<Alternatives>,
  find: Find,
  done: ReadonlySet<string>,
  direct: ReadonlySet<string> = done,
): Set<string> {
  const have = new Set(done);
  for (const code of asked.flat()) {
    const wanted = find(code);
    const other =
      wanted?.equivalents?.some((all) => all.every((c) => direct.has(c))) ||
      [...done].some((passed) => sameName(find(passed), wanted)) ||
      [...direct].some((taken) => countsAs(find(taken), code));
    if (other) have.add(code);
  }
  return have;
}

type Known = ReturnType<Find>;

export const sameName = (one: Known, other: Known) =>
  one !== undefined && one.name === other?.name;

/** Whether the code alone gives the course, read from the other end: `OLD` counts as `NEW`. */
export const countsAs = (course: Known, code: string) =>
  course?.equivalents?.some((all) => all.length === 1 && all[0] === code) ??
  false;
