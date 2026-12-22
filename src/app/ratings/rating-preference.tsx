import { useId } from "react";
import { PREFERENCE_STEPS, meets } from "../../planner/prefer";
import { personName, plural } from "../../text/format";
import { useWorkspace } from "../planner/workspace";
import { describeRating } from "./describe";

/**
 * An optional choice for each course: the Sections of a well rated Professor come first. Nothing
 * leaves the search, and the score of a schedule stays the same (ADR 0002).
 */
export function RatingPreference({ onChange }: { onChange?: () => void }) {
  const { request, choices, choose, names, reviews, reviewsPublished } =
    useWorkspace();
  const id = useId();
  if (!reviewsPublished || !request) return null;
  const { prefer } = choices;
  // A course that left the list may still be in the address.
  const chosen = request.candidates.filter(({ code }) => prefer[code]).length;
  const set = (next: Record<string, number>) => {
    choose({ prefer: next });
    onChange?.();
  };
  return (
    <details className="rounded-card border border-line bg-surface">
      <summary className="flex min-h-11 cursor-pointer items-center px-3 text-sm font-semibold">
        Priorizar docentes pela nota
        {chosen > 0 &&
          ` · ${plural(chosen, "disciplina", "disciplinas")} com prioridade`}
      </summary>
      <div className="space-y-3 border-t border-line p-3 text-sm">
        <p className="text-ink-muted">
          Opcional. As turmas escolhidas aparecem primeiro; nenhuma sai da busca
          e a nota da grade não muda. Muitos docentes ainda não têm avaliação.
        </p>
        <ul className="space-y-3">
          {request.candidates.map(({ code, sections }) => {
            const professors = [
              ...new Set(sections.flatMap((s) => s.professors)),
            ];
            const rated = professors
              .flatMap((name) => {
                const rating = reviews.ratings.get(name);
                return rating ? [{ name, rating }] : [];
              })
              .sort((a, b) => b.rating.value - a.rating.value);
            const min = prefer[code];
            const ahead =
              min === undefined
                ? 0
                : sections.filter((s) => meets(s, reviews.ratings, min)).length;
            const field = `${id}-${code}`;
            return (
              <li key={code} className="space-y-1">
                <label htmlFor={field} className="block font-semibold">
                  {names.get(code) ?? code}
                </label>
                <p className="text-xs text-ink-muted tabular-nums">
                  {rated.length} de{" "}
                  {plural(professors.length, "docente tem", "docentes têm")}{" "}
                  nota
                </p>
                <select
                  id={field}
                  value={min ?? ""}
                  disabled={rated.length === 0 && min === undefined}
                  onChange={(event) => {
                    const others = Object.fromEntries(
                      Object.entries(prefer).filter(([c]) => c !== code),
                    );
                    set(
                      event.target.value
                        ? { ...others, [code]: Number(event.target.value) }
                        : others,
                    );
                  }}
                  className="min-h-11 w-full max-w-xs rounded-control border border-line-strong bg-surface px-2"
                >
                  <option value="">Sem prioridade</option>
                  {PREFERENCE_STEPS.map((step) => (
                    <option key={step} value={step}>
                      Nota {step}% ou mais primeiro
                    </option>
                  ))}
                </select>
                {min !== undefined && (
                  <p role="status" className="text-xs tabular-nums">
                    {ahead === 0
                      ? "Nenhuma turma atende: a ordem fica como antes."
                      : `${ahead} de ${plural(sections.length, "turma atende", "turmas atendem")} e ${ahead === 1 ? "vem" : "vêm"} primeiro.`}
                  </p>
                )}
                {rated.length > 0 && (
                  <ul className="text-xs text-ink-muted tabular-nums">
                    {rated.map(({ name, rating }) => (
                      <li key={name}>
                        {personName(name)}: {describeRating(rating)}
                      </li>
                    ))}
                  </ul>
                )}
              </li>
            );
          })}
        </ul>
        {chosen > 0 && (
          <button
            type="button"
            onClick={() => set({})}
            className="min-h-11 rounded-control border border-line-strong px-3 font-semibold hover:bg-tint"
          >
            Tirar todas as prioridades
          </button>
        )}
      </div>
    </details>
  );
}
