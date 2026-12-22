import type { OfferedCourse } from "../../adapters/unb/offering";
import type { Catalog } from "../../adapters/unb/catalog";
import { missingOf } from "../../equivalents/alternatives";
import { listOf, plural } from "../../text/format";

/** Some courses take sixteen ways in; the line stays short. */
const SHOWN = 3;

/**
 * The codes asked for that the student has under another one: an equivalent in the catalogue, in
 * either direction, or a course of the same name, as when `FGA0172` became `FGA0313`.
 */
function withRenamed(
  asked: readonly (readonly string[])[],
  catalog: Catalog,
  completed: ReadonlySet<string>,
): Set<string> {
  const have = new Set(completed);
  const met = (all: readonly string[]) => all.every((c) => completed.has(c));
  for (const code of asked.flat()) {
    const wanted = catalog.courses.get(code);
    const other =
      wanted?.equivalents?.some(met) ||
      [...completed].some((passed) => {
        const course = catalog.courses.get(passed);
        return (
          course &&
          (course.name === wanted?.name ||
            course.equivalents?.some((all) => all.join() === code))
        );
      });
    if (other) have.add(code);
  }
  return have;
}

/**
 * What a course asks for before it. It only warns: the published list is old, and a course the
 * student is taking now still counts as missing (ADR 0041).
 */
export function PrerequisiteNotice({
  code,
  catalog,
  courses,
  completed,
  onHistory,
}: {
  code: string;
  catalog: Catalog;
  courses: ReadonlyMap<string, Pick<OfferedCourse, "name">>;
  /** The courses that count as passed; null until the student tells them. */
  completed: ReadonlySet<string> | null;
  /** Opens the panel where the student says what was passed. */
  onHistory?: () => void;
}) {
  const asked = catalog.courses.get(code)?.prerequisites ?? null;
  const nameOf = (c: string) => {
    const name = catalog.courses.get(c)?.name ?? courses.get(c)?.name;
    return name ? `${name} (${c})` : c;
  };
  if (completed?.has(code)) return null;
  if (asked === null) {
    return (
      <span className="block text-xs text-ink-muted">
        Pré-requisitos não publicados: confira no SIGAA.
      </span>
    );
  }
  if (asked.length === 0) return null;
  if (!completed) {
    return (
      <span className="block text-xs text-ink-muted">
        Pede antes:{" "}
        {asked
          .slice(0, SHOWN)
          .map((all) => listOf(all.map(nameOf)))
          .join(", ou ")}
        {asked.length > SHOWN &&
          `, ou ${plural(asked.length - SHOWN, "outra opção", "outras opções")}`}
        .
        {onHistory && (
          <button
            type="button"
            onClick={onHistory}
            className="ml-1 min-h-11 text-left font-semibold text-accent underline md:min-h-6"
          >
            Marcar o que já cursei
          </button>
        )}
      </span>
    );
  }
  const missing = missingOf(asked, withRenamed(asked, catalog, completed));
  if (missing.length === 0) return null;
  return (
    <span className="block text-xs text-mid">
      <b>Falta pré-requisito:</b> {listOf(missing.map(nameOf))}
      {asked.length > 1 && ", ou outra opção que a matéria aceita"}. Se você
      está cursando agora, só vale depois de passar; confira no SIGAA.
    </span>
  );
}
