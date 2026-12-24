import type { ProfessorChoices } from "../../planner/professors";

/** The address carries everything, also who was avoided (ADR 0053): the student is told, not stopped. */
export function LinkNotice({ professors }: { professors: ProfessorChoices }) {
  if (Object.keys(professors).length === 0) return null;
  return (
    <p className="text-sm text-ink-muted">
      O link desta página leva também os docentes que você quer e os que evita.
    </p>
  );
}
