"use client";

import { useId } from "react";
import { type Shift, shiftOf } from "../../adapters/unb/shifts";
import { currentVersions } from "../../curriculum/current";
import { byLevel } from "../../curriculum/progress";
import { type Curriculum, type CurriculumCourse } from "../../curriculum/read";
import { listOf } from "../../text/format";
import { useCurricula } from "../planner/use-curricula";
import { marked, unmarked } from "../planner/use-transcript";
import { useWorkspace } from "../planner/workspace";
import { semesterName, useDegree } from "./use-degree";

const NONE: readonly Curriculum[] = [];

const SHIFT: Record<Shift, string> = { day: "diurno", night: "noturno" };

/** "8150/1 noturno (atual)"; without a confirmed shift, "6360/2 (atual)" or "6360/1". */
function versionLabel({ code }: Curriculum, current: boolean): string {
  const shift = shiftOf(code);
  return [code, shift && SHIFT[shift], current && "(atual)"]
    .filter(Boolean)
    .join(" ");
}

const SELECT =
  "mt-1 min-h-11 w-full rounded-control border border-line bg-surface px-3 text-[15px]";

/** "Meu curso" (#129): the degree, the version of its Curriculum and what was already passed. */
export function DegreePanel() {
  const { offering, choose, record, saveRecord, names, go, title } =
    useWorkspace();
  const state = useCurricula();
  const degreeId = useId();
  const versionId = useId();
  const curricula = state.status === "ready" ? state.curricula : NONE;
  const { degrees, active, fromTranscript, nameOf, fulfilled, pending, hours } =
    useDegree(curricula);

  const header = (
    <div>
      <h2
        id="panel-title"
        ref={title}
        tabIndex={-1}
        className="text-2xl leading-tight font-bold tracking-tight"
      >
        Meu curso
      </h2>
      <p className="mt-1 text-sm text-ink-muted">
        Marque o que você já cursou. O que falta aparece no próximo passo.
      </p>
    </div>
  );
  if (state.status !== "ready") {
    return (
      <section className="space-y-4">
        {header}
        <p
          role="status"
          className="rounded-card border border-line bg-surface p-4 text-sm"
        >
          {state.status === "loading"
            ? "Carregando as matrizes…"
            : "As matrizes ainda não foram carregadas. Sem internet, abra esta tela uma vez com conexão para guardá-las no aparelho."}
        </p>
        <button
          type="button"
          className="min-h-11 text-sm font-semibold text-accent"
          onClick={() => go("courses")}
        >
          Buscar disciplinas
        </button>
      </section>
    );
  }

  const versions =
    degrees.find(({ name }) => name === active?.degree)?.versions ?? [];

  const current = currentVersions(
    versions,
    Number(offering.term.slice(0, 4)),
    shiftOf,
  );

  /** Picking the one the transcript names takes it off the address again. */
  function pickCurriculum(code: string | null) {
    choose({ curriculum: code === record.curriculum ? null : code });
  }
  function pickDegree(name: string) {
    const found = degrees.find((degree) => degree.name === name);
    if (!found) return choose({ curriculum: null });
    pickCurriculum(
      (
        found.versions.find(({ code }) => code === record.curriculum) ??
        found.versions[0]
      ).code,
    );
  }

  function setPassed(courses: readonly CurriculumCourse[], on: boolean) {
    // Marking leaves alone what already counts: an equivalent was not taken. Undoing a course
    // that an equivalent fulfils undoes that equivalent.
    const codes = courses.flatMap((course) => {
      if (on) return fulfilled.has(course.code) ? [] : [course.code];
      return [course.code, ...(fulfilled.get(course.code) ?? [])];
    });
    const next = on ? marked(record, codes) : unmarked(record, new Set(codes));
    saveRecord({
      ...next,
      names: {
        ...Object.fromEntries(courses.map((c) => [c.code, nameOf(c)])),
        ...record.names,
      },
    });
  }
  /** " cumprida por Nome (CÓDIGO)" when the course was not passed itself. */
  function fulfilledBy(course: CurriculumCourse): string | null {
    const codes = fulfilled.get(course.code);
    return codes?.length
      ? `cumprida por ${codes.map((code) => `${names.get(code) ?? code} (${code})`).join(" e ")}`
      : null;
  }
  const left = pending.reduce((sum, { courses }) => sum + courses.length, 0);
  const optional = active?.courses.filter(({ mandatory }) => !mandatory) ?? [];
  const mandatory = active?.courses.filter(({ mandatory }) => mandatory) ?? [];
  return (
    <section className="space-y-4">
      {header}
      {state.sample && (
        <span className="inline-block rounded-full border border-dashed border-line-strong px-2 text-xs font-medium text-ink-muted">
          matrizes de exemplo
        </span>
      )}
      <div className="grid gap-3 sm:grid-cols-2">
        <div>
          <label htmlFor={degreeId} className="text-sm font-semibold">
            Curso
          </label>
          <select
            id={degreeId}
            className={SELECT}
            value={active?.degree ?? ""}
            onChange={(event) => pickDegree(event.target.value)}
          >
            <option value="">Escolha o curso</option>
            {degrees.map(({ name }) => (
              <option key={name} value={name}>
                {name}
              </option>
            ))}
          </select>
        </div>
        {active && versions.length > 1 && (
          <div>
            <label htmlFor={versionId} className="text-sm font-semibold">
              Matriz
            </label>
            <select
              id={versionId}
              className={SELECT}
              value={active.code}
              onChange={(event) => pickCurriculum(event.target.value)}
            >
              {versions.map((version) => (
                <option key={version.code} value={version.code}>
                  {versionLabel(version, current.has(version.code))}
                </option>
              ))}
            </select>
          </div>
        )}
      </div>
      {record.curriculum && (
        <p className="text-sm text-ink-muted">
          {fromTranscript
            ? `Achada no seu histórico: ${record.curriculum}. Ela fica só neste aparelho.`
            : `O seu histórico fala da matriz ${record.curriculum}, que ainda não temos. Escolha uma acima.`}{" "}
          {fromTranscript && active !== fromTranscript && (
            <button
              type="button"
              className="min-h-11 font-semibold text-accent underline"
              onClick={() => choose({ curriculum: null })}
            >
              Usar a do histórico
            </button>
          )}
        </p>
      )}
      {!active && (
        <p className="text-sm text-ink-muted">
          Escolha o curso acima para marcar, semestre por semestre, o que você
          já cursou.
        </p>
      )}
      {state.refused.length > 0 && (
        <p
          role="alert"
          className="rounded-card bg-mid-soft p-3 text-sm text-mid"
        >
          A matriz {listOf(state.refused)} não pôde ser lida e ficou de fora, em
          vez de aparecer incompleta.
        </p>
      )}
      {active && hours && (
        <>
          {active.confidence === "unconfirmed" && (
            <p className="rounded-card bg-mid-soft p-3 text-sm text-mid">
              Currículo não confirmado: a lista de obrigatórias ou as horas
              podem não bater com o SIGAA. Confira lá antes de decidir.
            </p>
          )}
          <p className="rounded-card bg-accent-soft p-3 text-sm font-semibold text-accent">
            Faltam {hours.mandatoryLeft} h de obrigatórias
            {hours.optionalLeft === null
              ? `. Optativas já cursadas: ${hours.optionalDone} h.`
              : ` e ${hours.optionalLeft} h de optativas.`}
          </p>
          <section
            aria-label="O que você já cursou"
            className="rounded-card border border-line bg-surface p-4"
          >
            <h3 className="text-xl font-bold">
              Já cursou · {mandatory.length - left} de {mandatory.length}{" "}
              obrigatórias
            </h3>
            <p className="text-sm text-ink-muted">
              Marque um semestre inteiro de uma vez e desmarque o que não
              cursou. Fica só neste aparelho.
            </p>
            {byLevel(mandatory).map(({ level, courses }) => {
              const all = courses.every((course) => fulfilled.has(course.code));
              return (
                <fieldset key={level ?? "none"} className="mt-3">
                  <legend className="flex w-full flex-wrap items-center justify-between gap-2">
                    <span className="font-bold">{semesterName(level)}</span>
                    {level !== null && (
                      <button
                        type="button"
                        className="min-h-11 rounded-control bg-tint px-3 text-xs font-bold"
                        onClick={() => setPassed(courses, !all)}
                      >
                        {all
                          ? `Desmarcar o ${semesterName(level)}`
                          : `Marcar o ${semesterName(level)} inteiro`}
                      </button>
                    )}
                  </legend>
                  <ul>
                    {courses.map((course) => (
                      <li key={course.code}>
                        <label className="flex min-h-11 items-center gap-3 border-b border-line text-sm">
                          <input
                            type="checkbox"
                            checked={fulfilled.has(course.code)}
                            onChange={(event) =>
                              setPassed([course], event.target.checked)
                            }
                          />
                          <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                            {nameOf(course)}
                            {fulfilledBy(course) && (
                              <span className="block text-xs text-ink-muted">
                                {fulfilledBy(course)}
                              </span>
                            )}
                          </span>
                          <span className="text-xs text-ink-muted">
                            {course.code}
                          </span>
                        </label>
                      </li>
                    ))}
                  </ul>
                </fieldset>
              );
            })}
          </section>
          <details className="rounded-card border border-line bg-surface p-3">
            <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">
              Optativas que já cursei
            </summary>
            <ul>
              {optional.map((course) => (
                <li key={course.code}>
                  <label className="flex min-h-11 items-center gap-3 border-b border-line text-sm">
                    <input
                      type="checkbox"
                      checked={fulfilled.has(course.code)}
                      onChange={(event) =>
                        setPassed([course], event.target.checked)
                      }
                    />
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      {nameOf(course)}
                      {fulfilledBy(course) && (
                        <span className="block text-xs text-ink-muted">
                          {fulfilledBy(course)}
                        </span>
                      )}
                    </span>
                    <span className="text-xs text-ink-muted">
                      {course.code}
                    </span>
                  </label>
                </li>
              ))}
            </ul>
          </details>
          <div className="action-bar">
            <button
              type="button"
              className="primary w-full sm:w-auto"
              onClick={() => go("courses")}
            >
              Continuar: o que quero pegar →
            </button>
          </div>
        </>
      )}
    </section>
  );
}
