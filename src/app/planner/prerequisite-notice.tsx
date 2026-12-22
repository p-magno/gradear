import type { OfferedCourse } from "../../adapters/unb/offering";
import type { Catalog } from "../../adapters/unb/catalog";
import { withRenamed } from "../../curriculum/prerequisites";
import { missingOf } from "../../equivalents/alternatives";
import { normalizeName } from "../../questionnaire/eligible";
import { listOf, plural } from "../../text/format";

/** Some courses take sixteen ways in; the line stays short. */
const SHOWN = 3;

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
          `, ou mais ${plural(asked.length - SHOWN, "opção", "opções")}`}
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
  const find = (c: string) => {
    const course = catalog.courses.get(c);
    return course && { ...course, name: normalizeName(course.name) };
  };
  const missing = missingOf(asked, withRenamed(asked, find, completed));
  if (missing.length === 0) return null;
  return (
    <span className="block text-xs text-mid">
      <b>Falta pré-requisito:</b> {listOf(missing.map(nameOf))}
      {asked.length > 1 && ", ou outra opção que a matéria aceita"}. Se você
      está cursando agora, só vale depois de passar; confira no SIGAA.
    </span>
  );
}
