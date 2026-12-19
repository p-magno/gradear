import { useId, useState } from "react";
import type { OfferedCourse } from "../../adapters/unb/offering";
import { plural } from "../../text/format";

/** A course the student wants; `required` means no schedule without it. */
export interface Wanted {
  readonly code: string;
  readonly required: boolean;
}

const SHOWN = 8;

/** Compares without accents: "calculo" finds "Cálculo". */
function plain(text: string): string {
  return text
    .normalize("NFD")
    .replace(/\p{Diacritic}/gu, "")
    .toLowerCase();
}

export function searchCourses(
  courses: readonly OfferedCourse[],
  query: string,
): OfferedCourse[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return courses.filter(({ code, name }) => {
    const text = plain(`${code} ${name}`);
    return words.every((word) => text.includes(word));
  });
}

export function CoursePicker({
  courses,
  wanted,
  passed = [],
  onChange,
}: {
  courses: readonly OfferedCourse[];
  wanted: readonly Wanted[];
  passed?: readonly string[];
  onChange: (wanted: Wanted[]) => void;
}) {
  const [query, setQuery] = useState("");
  const searchId = useId();
  const chosen = new Set(wanted.map(({ code }) => code));
  const found = searchCourses(courses, query);
  const matches = found.filter(({ code }) => !chosen.has(code));
  const byCode = new Map(courses.map((course) => [course.code, course]));
  const credits = wanted.reduce(
    (sum, { code }) => sum + (byCode.get(code)?.credits ?? 0),
    0,
  );

  return (
    <section aria-labelledby={`${searchId}-title`}>
      <h2 id={`${searchId}-title`} className="sr-only">
        Disciplinas que você quer
      </h2>
      <label htmlFor={searchId} className="block text-sm font-semibold">
        Busque pelo nome ou pelo código
      </label>
      <input
        id={searchId}
        type="search"
        autoComplete="off"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Estruturas de Dados, FGA0146…"
        className="mt-2 min-h-12 w-full placeholder:text-ink-faint rounded-control border border-line-strong bg-surface px-3"
      />
      {query.trim() !== "" && (
        <ul className="mt-2 divide-y divide-line rounded-control border border-line bg-surface">
          {matches.slice(0, SHOWN).map(({ code, name, credits, sections }) => (
            <li key={code}>
              <button
                type="button"
                onClick={() => {
                  onChange([...wanted, { code, required: true }]);
                  setQuery("");
                }}
                className="flex min-h-11 w-full items-baseline gap-2 px-3 py-2 text-left hover:bg-accent-soft"
              >
                <span className="font-mono text-xs text-ink-muted">{code}</span>
                <span className="min-w-0 flex-1 text-sm [overflow-wrap:anywhere]">
                  {name}
                </span>
                <span className="max-w-20 text-xs text-ink-muted">
                  {passed.includes(code) && "já cursada · "}
                  {plural(credits, "crédito", "créditos")} ·{" "}
                  {plural(sections.length, "turma", "turmas")}
                </span>
              </button>
            </li>
          ))}
          {matches.length === 0 && (
            <li className="px-3 py-3 text-sm text-ink-muted">
              {found.length > 0
                ? "Essa disciplina já está na sua lista."
                : "Nenhuma disciplina ofertada com esse nome ou código."}
            </li>
          )}
          {matches.length > SHOWN && (
            <li className="px-3 py-2 text-xs text-ink-muted">
              Mais {matches.length - SHOWN}: escreva um pouco mais para achar.
            </li>
          )}
        </ul>
      )}
      {wanted.length > 0 && (
        <>
          <ul className="mt-4 space-y-2" aria-label="Disciplinas escolhidas">
            {wanted.map(({ code, required }) => {
              const name = byCode.get(code)?.name ?? code;
              return (
                <li
                  key={code}
                  className="flex items-center gap-2 rounded-control border border-line bg-surface py-1 pr-1 pl-3"
                >
                  <span className="min-w-0 flex-1">
                    <span className="block text-sm font-medium [overflow-wrap:anywhere]">
                      {name}
                    </span>
                    {passed.includes(code) && (
                      <span className="block text-xs text-bad">
                        Já cursada: fica fora das grades
                      </span>
                    )}
                    <span className="font-mono text-xs text-ink-muted">
                      {code}
                    </span>
                  </span>
                  <button
                    type="button"
                    aria-pressed={required}
                    aria-label={`${name}: obrigatória`}
                    onClick={() =>
                      onChange(
                        wanted.map((w) =>
                          w.code === code ? { code, required: !required } : w,
                        ),
                      )
                    }
                    className={`min-h-11 rounded-control border px-2 text-xs md:min-h-9 md:text-sm ${required ? "border-accent bg-accent-soft font-medium" : "border-dashed border-line-strong text-ink-muted"}`}
                  >
                    {required ? "✓ Obrigatória" : "Se couber"}
                  </button>
                  <button
                    type="button"
                    aria-label={`Tirar ${name}`}
                    onClick={() =>
                      onChange(wanted.filter((w) => w.code !== code))
                    }
                    className="size-11 shrink-0 rounded-control text-lg text-ink-muted hover:bg-surface-2 md:size-9"
                  >
                    ×
                  </button>
                </li>
              );
            })}
          </ul>
          <p className="mt-2 text-sm text-ink-muted">
            {plural(wanted.length, "disciplina", "disciplinas")},{" "}
            {plural(credits, "crédito", "créditos")} se entrarem todas.
          </p>
        </>
      )}
    </section>
  );
}
