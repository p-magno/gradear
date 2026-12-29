"use client";

import { useState } from "react";
import { travelMinutes } from "../../adapters/unb/campus";
import type { Alternatives, CatalogCourse } from "../../adapters/unb/catalog";
import type { Alternative } from "../../equivalents/alternatives";
import { coverageOf, loadedUnits } from "../../equivalents/units";
import { campusName, listOf, plural } from "../../text/format";
import { useWorkspace } from "../planner/workspace";

const BETWEEN_CAMPUSES = travelMinutes("gama", "darcy-ribeiro");

/** "2022-03-28" as "28/03/2022". */
function dateOf(day: string): string {
  return day.split("-").reverse().join("/");
}

/**
 * What was read on SIGAA of "it counts for these": the courses it counts for that were checked,
 * never the ones it is made of, and the oldest day among them.
 */
export function checkOf(
  countsFor: readonly string[],
  courses: ReadonlyMap<string, CatalogCourse>,
) {
  const codes: string[] = [];
  const days: string[] = [];
  for (const code of countsFor) {
    const day = courses.get(code)?.equivalencesCheckedAt;
    if (!day) continue;
    codes.push(code);
    days.push(day);
  }
  return {
    codes,
    day: days.sort((a, b) => a.localeCompare(b))[0],
    all: codes.length === countsFor.length,
  };
}

/** "MAT0025 e MAT0026, ou MAT0030": each list is required together, the lists are options. */
function describePrerequisites(
  prerequisites: Alternatives,
  nameOf: (code: string) => string,
): string {
  return (prerequisites ?? [])
    .map((codes) => listOf(codes.map((code) => `${code} · ${nameOf(code)}`)))
    .join(" ou ");
}

/** One alternative, with where it is, what it asks for and the button to accept it. */
export function EquivalentItem({
  alternative,
  check,
  on,
  travel,
  haveTranscript,
  nameOf,
  listed,
  heading: Heading = "h3",
  onAccept,
  onReject,
}: {
  alternative: Alternative;
  check: ReturnType<typeof checkOf>;
  on: boolean;
  /** The campuses that accepting would take into the search. */
  travel: readonly string[];
  haveTranscript: boolean;
  nameOf: (code: string) => string;
  /** The courses on the student's list. */
  listed: readonly string[];
  /** One level under the title it sits below. */
  heading?: "h3" | "h4";
  onAccept: () => void;
  onReject: () => void;
}) {
  const [confirmed, setConfirmed] = useState(false);
  const { courses, countsFor, passed } = alternative;
  /** Of what was already taken there is nothing left to ask, nor to wait for. */
  const state = passed ? null : alternative.state;
  const sections = courses.reduce((sum, c) => sum + c.sections, 0);
  const campuses = [
    ...new Set(courses.flatMap((c) => c.campuses.map((k) => k.campus))),
  ];
  const label = courses.map((c) => c.name).join(" + ");
  const missing = courses.flatMap((c) => c.missing ?? []);
  const acceptable = alternative.canAccept || alternative.needsConfirmation;
  const asked = courses.filter(
    (c) => !haveTranscript && c.prerequisites && c.prerequisites.length > 0,
  );
  const where =
    sections > 0
      ? `${campuses.map(campusName).join(", ")} · ${plural(sections, "turma", "turmas")}`
      : null;
  return (
    <li className="flex items-start gap-3 border-b border-line py-4 last:border-b-0">
      <div className="min-w-0 flex-1 space-y-1">
        <Heading className="font-bold [overflow-wrap:anywhere]">
          {[
            label === courses.map((c) => c.code).join(" + ") ? null : label,
            courses.map((c) => c.code).join(" + "),
            where,
          ]
            .filter(Boolean)
            .join(" · ")}
        </Heading>
        <p className="text-ink-muted">
          Vale por {listOf(countsFor.map(nameOf))}.
        </p>
        {check.day && (
          <p className="text-sm text-ink-muted">
            Conferida no SIGAA em {dateOf(check.day)}
            {!check.all && ` só para ${listOf(check.codes.map(nameOf))}`}.
          </p>
        )}
        {on && countsFor.some((code) => !listed.includes(code)) && (
          <p className="text-sm text-ink-muted">
            Também vale por{" "}
            {listOf(countsFor.filter((c) => !listed.includes(c)).map(nameOf))}:
            entra na sua lista só se você quiser.
          </p>
        )}
        {passed && (
          <p className="text-sm font-semibold">
            Você já cursou: conta como cumprida.
          </p>
        )}
        {state === "counted-not-taken" && (
          <p className="text-sm font-semibold">
            {courses.map((c) => c.code).join(" + ")} aparece como cumprida, mas
            não como cursada, por isso não vale por outra. Se você cursou,
            desfaça em “Histórico” e adicione de novo. Confira no SIGAA.
          </p>
        )}
        {state === "no-sections" && (
          <p className="text-sm text-ink-muted">Sem turma neste período.</p>
        )}
        {state === "together" && (
          <p className="text-sm text-ink-muted">
            Só vale com as duas juntas: aceitar as duas ainda não é possível.
          </p>
        )}
        {state === "missing-prerequisites" && (
          <p className="text-sm font-semibold">
            Antes, curse {listOf(missing.map((c) => `${c} · ${nameOf(c)}`))}.
          </p>
        )}
        {state === "unknown-prerequisites" && (
          <>
            <p className="text-sm font-semibold">
              Os pré-requisitos não foram publicados: confira no SIGAA.
            </p>
            <label className="flex min-h-11 items-center gap-2 text-sm md:min-h-9">
              <input
                type="checkbox"
                checked={confirmed}
                onChange={(event) => setConfirmed(event.target.checked)}
                className="size-4 accent-accent"
              />
              Conferi no SIGAA que posso cursar
            </label>
          </>
        )}
        {state === "unknown-campus" && (
          <p className="text-sm text-ink-muted">
            As turmas não dizem o campus: confira no SIGAA onde são as aulas.
          </p>
        )}
        {asked.map((c) => (
          <p key={c.code} className="text-sm text-ink-muted">
            Pede {describePrerequisites(c.prerequisites, nameOf)}.
          </p>
        ))}
        {!on && acceptable && !passed && travel.length > 0 && (
          <p className="text-sm text-mid">
            Aceitar inclui {listOf(travel.map(campusName))} na busca: reserve{" "}
            {BETWEEN_CAMPUSES} minutos por deslocamento.
          </p>
        )}
      </div>
      {(on || (acceptable && !passed)) && (
        <button
          type="button"
          aria-pressed={on}
          aria-label={`${on ? "Tirar" : "Aceitar"} ${label}`}
          disabled={!on && alternative.needsConfirmation && !confirmed}
          onClick={on ? onReject : onAccept}
          className={`min-h-11 shrink-0 rounded-control border px-4 text-sm font-semibold disabled:bg-tint disabled:text-ink-muted md:min-h-9 ${on ? "border-accent bg-accent-soft" : "border-line-strong bg-surface hover:bg-tint"}`}
        >
          {on ? "Tirar" : "Aceitar"}
        </button>
      )}
    </li>
  );
}

/** The equivalent courses that the student may accept (#95, ADR 0031). */
export function EquivalentsPanel() {
  const {
    offering,
    catalog,
    names,
    choices,
    suggestions,
    accept,
    reject,
    record,
    go,
    title,
  } = useWorkspace();
  const nameOf = (code: string) => names.get(code) ?? code;
  // Only the FCTE offering is published for now: a course of a unit that offers nothing in the
  // data is "not loaded yet", not "no section this term" (ADR 0030).
  const loaded = loadedUnits({
    courses: offering.courses.map(
      ({ code }) => catalog.courses.get(code) ?? {},
    ),
  });
  const notLoaded = suggestions.items.some(({ courses }) =>
    courses.some(
      ({ sections, unit }) =>
        sections === 0 && coverageOf(unit, loaded) === "not-loaded",
    ),
  );
  const { source } = catalog;
  const order = ["can-accept", "unknown-campus", "unknown-prerequisites"];
  const items = [...suggestions.items].sort(
    (a, b) =>
      Number(a.state === "no-sections") - Number(b.state === "no-sections") ||
      Number(!order.includes(a.state)) - Number(!order.includes(b.state)),
  );
  const checks = new Map(
    items.map(({ key, countsFor }) => [
      key,
      checkOf(countsFor, catalog.courses),
    ]),
  );
  const unchecked = [...checks.values()].some(({ all }) => !all);
  return (
    <section className="space-y-4">
      <div>
        <h2
          id="panel-title"
          ref={title}
          tabIndex={-1}
          className="text-2xl leading-tight font-bold tracking-tight"
        >
          Também dá em outro campus
        </h2>
        <p className="mt-1 text-sm text-ink-muted">
          Cada equivalência só entra na sua seleção se você aceitar.
        </p>
      </div>
      {notLoaded && (
        <p className="rounded-card bg-mid-soft p-3 text-sm text-mid">
          As turmas de outras unidades ainda não foram carregadas: por isso
          muitas equivalências aparecem sem turma neste período.
        </p>
      )}
      {items.length === 0 ? (
        <div className="space-y-3 rounded-card border border-line p-4">
          {choices.wanted.length === 0 && record.pending.length === 0 && (
            <p>Escolha disciplinas para ver o que conta como elas.</p>
          )}
          {suggestions.none.length > 0 && (
            <p>
              Na lista da UnB, {listOf(suggestions.none.map(nameOf))}{" "}
              {suggestions.none.length === 1 ? "não tem" : "não têm"}{" "}
              equivalente.
            </p>
          )}
          {suggestions.unknown.length > 0 && (
            <p>
              Ainda não sabemos se há equivalente para{" "}
              {listOf(suggestions.unknown.map(nameOf))}.
            </p>
          )}
          <button
            type="button"
            className="primary"
            onClick={() => go("courses")}
          >
            Escolher disciplinas
          </button>
        </div>
      ) : (
        <ul aria-label="Equivalências">
          {items.map((alternative) => {
            const where = alternative.courses.flatMap((c) =>
              c.campuses.map((k) => k.campus),
            );
            const reachable = where.some(
              (campus) =>
                campus === "unknown" || choices.campuses.includes(campus),
            );
            return (
              <EquivalentItem
                key={alternative.key}
                alternative={alternative}
                check={checks.get(alternative.key)!}
                on={choices.alternatives.includes(alternative.key)}
                travel={reachable ? [] : [...new Set(where)]}
                haveTranscript={
                  record.passed.length > 0 || record.pending.length > 0
                }
                nameOf={nameOf}
                listed={choices.wanted.map(({ code }) => code)}
                onAccept={() => accept(alternative)}
                onReject={() => reject(alternative)}
              />
            );
          })}
        </ul>
      )}
      {items.length > 0 && suggestions.unknown.length > 0 && (
        <p className="text-sm text-ink-muted">
          Ainda não sabemos se há equivalente para{" "}
          {listOf(suggestions.unknown.map(nameOf))}.
        </p>
      )}
      <footer className="space-y-1 rounded-card bg-accent-soft p-3 text-sm text-accent">
        {source ? (
          <>
            <p>
              {source.publisher}, {source.title}. Licença {source.license}.
              {source.equivalencesAt &&
                ` Equivalências de ${dateOf(source.equivalencesAt)}.`}
            </p>
            <p>
              <a
                href={source.url}
                rel="noopener noreferrer"
                className="underline"
              >
                {source.url}
              </a>
            </p>
            {source.verified && (
              <p>
                {plural(
                  source.verified.count,
                  "disciplina conferida",
                  "disciplinas conferidas",
                )}{" "}
                no{" "}
                <a
                  href={source.verified.url}
                  rel="noopener noreferrer"
                  className="underline"
                >
                  SIGAA
                </a>{" "}
                até {dateOf(source.verified.checkedAt)}.
              </p>
            )}
          </>
        ) : (
          <p>A fonte do catálogo não veio com estes dados.</p>
        )}
        {unchecked && <p>Confira no SIGAA antes de se matricular.</p>}
      </footer>
    </section>
  );
}
