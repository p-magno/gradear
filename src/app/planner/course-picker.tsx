import { useId, useRef, useState } from "react";
import type { OfferedCourse } from "../../adapters/unb/offering";
import type { Section } from "../../engine/section";
import { KNOWN_CAMPUSES, inCampuses } from "../../adapters/unb/campus";
import { campusName, plural } from "../../text/format";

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

export function searchCourses<
  Course extends Pick<OfferedCourse, "code" | "name">,
>(courses: readonly Course[], query: string): Course[] {
  const words = plain(query).split(/\s+/).filter(Boolean);
  if (words.length === 0) return [];
  return courses.filter(({ code, name }) => {
    const text = plain(`${code} ${name}`);
    return words.every((word) => text.includes(word));
  });
}

/** "Gama: 3 turmas · Darcy Ribeiro: 1 turma", in the order the campuses are listed. */
function describeCampuses(sections: readonly Section[]): string {
  const counts = new Map<string, number>();
  for (const { campus } of sections) {
    counts.set(campus, (counts.get(campus) ?? 0) + 1);
  }
  const order = [...KNOWN_CAMPUSES, "unknown"];
  return order
    .filter((campus) => counts.has(campus))
    .map(
      (campus) =>
        `${campusName(campus)}: ${plural(counts.get(campus) ?? 0, "turma", "turmas")}`,
    )
    .join(" · ");
}

export function CoursePicker({
  courses,
  wanted,
  passed = [],
  accepted,
  onChange,
  onCampuses,
}: {
  courses: readonly OfferedCourse[];
  wanted: readonly Wanted[];
  passed?: readonly string[];
  /** Campuses whose Sections enter the Schedules. */
  accepted: readonly string[];
  onChange: (wanted: Wanted[]) => void;
  onCampuses: (campuses: string[]) => void;
}) {
  const [query, setQuery] = useState("");
  const searchId = useId();
  const campusControl = useRef<HTMLFieldSetElement>(null);
  const chosen = new Set(wanted.map(({ code }) => code));
  const found = searchCourses(courses, query);
  const matches = found.filter(({ code }) => !chosen.has(code));
  const byCode = new Map(courses.map((course) => [course.code, course]));
  const present = new Set(
    courses.flatMap((c) => c.sections.map((s) => s.campus)),
  );
  // With only Gama in the data there is nothing to choose, and the screen stays as it was.
  const campuses = KNOWN_CAMPUSES.filter(
    (campus) => present.has(campus) || accepted.includes(campus),
  );
  const showCampus = campuses.length > 1 || accepted.join() !== "gama";
  const credits = wanted.reduce(
    (sum, { code }) => sum + (byCode.get(code)?.credits ?? 0),
    0,
  );

  return (
    <div>
      {showCampus && (
        <fieldset ref={campusControl} tabIndex={-1} className="mb-4">
          <legend className="text-sm font-semibold">Campus</legend>
          <div className="mt-2 flex flex-wrap gap-2">
            {campuses.map((campus) => {
              const on = accepted.includes(campus);
              return (
                <label
                  key={campus}
                  className={`flex min-h-11 items-center gap-2 rounded-control border px-3 text-sm md:min-h-9 ${on ? "border-accent bg-accent-soft font-medium" : "border-line-strong"}`}
                >
                  <input
                    type="checkbox"
                    checked={on}
                    disabled={on && accepted.length === 1}
                    onChange={() =>
                      onCampuses(
                        campuses.filter((other) =>
                          other === campus ? !on : accepted.includes(other),
                        ),
                      )
                    }
                  />
                  {campusName(campus)}
                </label>
              );
            })}
          </div>
          <p className="mt-1 text-xs text-ink-muted">
            Só as turmas dos campi marcados entram nas grades.
          </p>
        </fieldset>
      )}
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
                  {(showCampus ||
                    sections.some((s) => s.campus === "unknown")) && (
                    <span className="block text-xs text-ink-muted">
                      {describeCampuses(sections)}
                    </span>
                  )}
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
              const offered = byCode.get(code);
              const name = offered?.name ?? code;
              const elsewhere = offered
                ? campuses.filter(
                    (campus) =>
                      !accepted.includes(campus) &&
                      offered.sections.some((s) => s.campus === campus),
                  )
                : [];
              const stranded =
                offered && inCampuses(offered.sections, accepted).length === 0;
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
                    {stranded && (
                      <span className="block text-xs text-bad">
                        Sem turma em {accepted.map(campusName).join(" ou ")}.
                        {elsewhere.length > 0 && " Há turma em outro campus:"}
                        <span className="mt-1 flex flex-wrap gap-2">
                          {elsewhere.map((campus) => (
                            <button
                              key={campus}
                              type="button"
                              onClick={() => {
                                onCampuses(
                                  campuses.filter(
                                    (other) =>
                                      other === campus ||
                                      accepted.includes(other),
                                  ),
                                );
                                // The button goes away: its focus goes to the campus control.
                                campusControl.current?.focus();
                              }}
                              className="min-h-11 rounded-control border border-line-strong bg-surface px-2 text-ink md:min-h-9"
                            >
                              Aceitar {campusName(campus)}
                            </button>
                          ))}
                        </span>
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
    </div>
  );
}
