"use client";

import { KNOWN_CAMPUSES, travelMinutes } from "../../adapters/unb/campus";
import { campusName, plural } from "../../text/format";
import { scheduleKey } from "../planner/schedule-list";
import { useWorkspace } from "../planner/workspace";

const BETWEEN_CAMPUSES = travelMinutes("gama", "darcy-ribeiro");

function Tick({ on }: { on: boolean }) {
  return (
    <svg
      aria-hidden
      viewBox="0 0 24 24"
      className="size-6 fill-none stroke-current stroke-2"
    >
      <path d={on ? "m5 12 5 5 9-10" : "M12 5v14M5 12h14"} />
    </svg>
  );
}

/** Which campuses the student accepts, and what each one costs in travel (#95). */
export function CampusPanel() {
  const { offering, sample, choices, chooseCampuses, go, title, open, home } =
    useWorkspace();
  const accepted = choices.campuses;
  const sections = offering.courses.flatMap((course) => course.sections);
  const count = (campus: string) =>
    sections.filter((section) => section.campus === campus).length;
  const unknown = count("unknown");
  const shown = KNOWN_CAMPUSES.filter(
    (campus) => count(campus) > 0 || accepted.includes(campus),
  );
  const inSearch = shown
    .filter((campus) => accepted.includes(campus))
    .reduce((sum, campus) => sum + count(campus), unknown);
  const several = accepted.length > 1;

  return (
    <section className="space-y-4">
      <div>
        <h2
          id="panel-title"
          ref={title}
          tabIndex={-1}
          className="text-2xl leading-tight font-bold tracking-tight"
        >
          Em quais campi você aceita aulas?
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          {shown.length > 1
            ? "A busca inclui apenas os campi marcados. Escolha pelo menos um."
            : `Neste período só há turmas em ${campusName(shown[0] ?? "gama")}.`}
          {home.length > 0 &&
            home.join() === accepted.join() &&
            ` Já marcamos ${home.map(campusName).join(" e ")}, onde o seu curso tem mais disciplinas.`}
        </p>
      </div>
      <div data-tour="campus" className="grid gap-3 sm:grid-cols-2">
        {shown.map((campus) => {
          const on = accepted.includes(campus);
          return (
            <button
              key={campus}
              type="button"
              aria-pressed={on}
              disabled={on && accepted.length === 1}
              onClick={() =>
                chooseCampuses(
                  KNOWN_CAMPUSES.filter((other) =>
                    other === campus ? !on : accepted.includes(other),
                  ),
                )
              }
              className={`grid min-h-[70px] grid-cols-[36px_1fr_auto] items-center gap-3 rounded-card border p-3 text-left sm:min-h-[94px] sm:grid-cols-[42px_1fr_auto] sm:p-4 ${on ? "border-accent bg-accent-soft shadow-[inset_0_0_0_1px_var(--accent)]" : "border-line bg-surface"}`}
            >
              <span
                className={`grid size-9 place-items-center rounded-control sm:size-[42px] ${on ? "bg-rail text-on-rail" : "bg-accent-soft text-accent"}`}
              >
                <svg
                  aria-hidden
                  viewBox="0 0 24 24"
                  className="size-5 fill-none stroke-current stroke-2"
                >
                  <path d="M3 10 12 4l9 6M5 10v8m4-8v8m6-8v8m4-8v8M3 20h18" />
                </svg>
              </span>
              <span>
                <span className="block font-bold">{campusName(campus)}</span>
                <span className="block text-sm font-medium text-ink-muted">
                  {plural(count(campus), "turma", "turmas")}
                  {sample && " de exemplo"}
                </span>
              </span>
              <Tick on={on} />
            </button>
          );
        })}
      </div>
      <div className="space-y-2 rounded-card bg-accent-soft p-4 text-accent">
        <p className="text-xl font-bold">
          {plural(inSearch, "turma", "turmas")} na busca
        </p>
        {unknown > 0 && (
          <p className="text-sm">
            {unknown} com campus não informado entram em qualquer escolha.
          </p>
        )}
        <p className="flex items-center gap-2 text-sm">
          <svg
            aria-hidden
            viewBox="0 0 24 24"
            className="size-5 shrink-0 fill-none stroke-current stroke-2"
          >
            <path d="M5 4h14v12H5zM5 11h14M8 20v-4m8 4v-4" />
          </svg>
          {several ? "Reserve" : "Entre campi, considere"} {BETWEEN_CAMPUSES}{" "}
          minutos por deslocamento.
        </p>
      </div>
      <div className="flex flex-wrap gap-3">
        <button type="button" className="primary" onClick={() => go("courses")}>
          Buscar disciplinas →
        </button>
        {open && (
          <button
            type="button"
            className="min-h-11 rounded-control border border-line bg-surface px-4 text-sm font-semibold"
            onClick={() => go("week", scheduleKey(open))}
          >
            Voltar à semana
          </button>
        )}
      </div>
    </section>
  );
}
