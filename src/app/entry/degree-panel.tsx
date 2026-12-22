"use client";

import { useId, useState } from "react";
import {
  type Curriculum,
  type CurriculumCourse,
  degreesOf,
  findCurriculum,
} from "../../curriculum/read";
import {
  type Offer,
  byLevel,
  equivalentUsed,
  fulfilledIn,
  hoursOf,
  offerOf,
  pendingByLevel,
} from "../../curriculum/progress";
import { coverageOf, loadedUnits, unitLabel } from "../../equivalents/units";
import { campusName, listOf, plural } from "../../text/format";
import { useCurricula } from "../planner/use-curricula";
import { marked, takenOf, unmarked } from "../planner/use-transcript";
import { useWorkspace } from "../planner/workspace";

const levelName = (level: number | null) =>
  level === null ? "Sem nível fixo" : `${level}º nível`;

const versionLabel = ({ code }: Curriculum, current: boolean) =>
  current ? `${code} (atual)` : code;

const SELECT =
  "mt-1 min-h-11 w-full rounded-control border border-line bg-surface px-3 text-[15px]";

function Choose({
  name,
  on,
  onToggle,
}: {
  name: string;
  on: boolean;
  onToggle: () => void;
}) {
  return (
    <button
      type="button"
      aria-pressed={on}
      aria-label={`Escolher ${name}`}
      onClick={onToggle}
      className={`min-h-11 shrink-0 rounded-control px-3 text-xs font-bold ${on ? "bg-accent text-on-accent" : "border border-line bg-tint"}`}
    >
      {on ? "Escolhida ✓" : "Escolher"}
    </button>
  );
}

/** Which Sections the Course has this Term, said in words that do not depend on the colour. */
function Where({ offer, where }: { offer: Offer; where: readonly string[] }) {
  const { offering } = useWorkspace();
  let text = `Com turma em ${offering.term}`;
  if (offer === "none") text = `Sem turma em ${offering.term}`;
  if (offer === "not-loaded") text = "Turmas ainda não carregadas";
  if (offer === "unknown") text = "Ainda não sabemos se tem turma";
  if (offer === "other-campus") {
    text = `Turma só em ${listOf(where.map(campusName))}`;
  }
  return <span className={offer === "open" ? "" : "text-mid"}>{text}</span>;
}

/** Why "Seguir para o caminho guiado" is still disabled, based on what remains of the matrix. */
function guideDisabledHint(offers: readonly Offer[]): string {
  if (offers.includes("open")) {
    return 'Toque em "Escolher" em pelo menos uma disciplina com turmas disponíveis para avançar.';
  }
  if (offers.includes("other-campus")) {
    return "As turmas disponíveis desta matriz estão em outro campus. Aceite outro campus acima ou procure disciplinas na aba Disciplinas.";
  }
  if (offers.includes("not-loaded")) {
    return "As turmas deste curso ainda não foram carregadas. Confira no SIGAA ou procure disciplinas de outras unidades na aba Disciplinas.";
  }
  return "Não há turmas disponíveis desta matriz para escolher agora. Procure outras disciplinas na aba Disciplinas.";
}

/** "Meu curso" (#129): the degree and the version of its Curriculum, and what is left of it. */
export function DegreePanel() {
  const {
    offering,
    choices,
    choose,
    record,
    saveRecord,
    chooseWanted,
    names,
    catalog,
    request,
    go,
    title,
  } = useWorkspace();
  const state = useCurricula();
  const degreeId = useId();
  const versionId = useId();
  const guideHintId = useId();
  /** Only the student opens or closes it: marking a course must not fold the list. */
  const [markOpen, setMarkOpen] = useState(record.passed.length === 0);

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
        Escolha o curso e a matriz para ver o que falta, nível por nível.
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

  const { curricula } = state;
  const degrees = degreesOf(curricula);
  const fromTranscript = findCurriculum(curricula, record.curriculum);
  const active =
    findCurriculum(curricula, choices.curriculum) ?? fromTranscript;
  const versions =
    degrees.find(({ name }) => name === active?.degree)?.versions ?? [];

  /** The newest version that is already in force in the term of the offering. */
  const inForce = versions.find(
    ({ inForceFrom }) =>
      (inForceFrom ?? 0) <= Number(offering.term.slice(0, 4)),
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

  /** The offering and the catalogue write the accents; the curriculum may not. */
  const nameOf = (course: CurriculumCourse) =>
    names.get(course.code) ?? course.name;
  const done = new Set(record.passed);
  const taken = takenOf(record);
  const offered = new Map(
    offering.courses.map((course) => [course.code, course]),
  );
  const wantedCodes = choices.wanted.map(({ code }) => code);

  function setPassed(courses: readonly CurriculumCourse[], on: boolean) {
    // Marking leaves alone what already counts: an equivalent was not taken. Undoing a course
    // that an equivalent fulfils undoes that equivalent.
    const codes = courses.flatMap((course) => {
      if (on) return fulfilled.has(course.code) ? [] : [course.code];
      return [course.code, ...(equivalentUsed(course, done, taken) ?? [])];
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
    const codes = fulfilled.has(course.code)
      ? equivalentUsed(course, done, taken)
      : null;
    return codes
      ? `cumprida por ${codes.map((code) => `${names.get(code) ?? code} (${code})`).join(" e ")}`
      : null;
  }
  function toggleWanted(code: string) {
    chooseWanted(
      wantedCodes.includes(code)
        ? choices.wanted.filter((wanted) => wanted.code !== code)
        : [...choices.wanted, { code, required: false }],
    );
  }
  const whereOf = (code: string) => [
    ...new Set((offered.get(code)?.sections ?? []).map(({ campus }) => campus)),
  ];
  const loaded = loadedUnits({
    courses: offering.courses.map(
      ({ code }) => catalog.courses.get(code) ?? {},
    ),
  });
  const offerAt = ({ code, unit }: CurriculumCourse) =>
    offerOf(code, offered, choices.campuses, coverageOf(unit, loaded));

  const fulfilled = active
    ? fulfilledIn(active, done, taken)
    : new Set<string>();
  const pending = active ? pendingByLevel(active, done, taken) : [];
  const pendingCount = pending.reduce(
    (sum, { courses }) => sum + courses.length,
    0,
  );
  const hours = active ? hoursOf(active, done, taken) : null;
  const optional = active?.courses.filter(({ mandatory }) => !mandatory) ?? [];
  const mandatory = active?.courses.filter(({ mandatory }) => mandatory) ?? [];
  /** The units of the pending courses whose Sections the data do not have yet. */
  const notLoaded = [
    ...new Set(
      pending.flatMap(({ courses }) =>
        courses.flatMap((course) =>
          course.unit && offerAt(course) === "not-loaded"
            ? [unitLabel(course.unit)]
            : [],
        ),
      ),
    ),
  ];
  const elsewhere = pending.some(({ courses }) =>
    courses.some((course) => offerAt(course) === "other-campus"),
  );
  const remainingOffers = [
    ...pending.flatMap(({ courses }) => courses),
    ...optional.filter((course) => !fulfilled.has(course.code)),
  ].map(offerAt);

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
                  {versionLabel(version, version === inForce)}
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
          Sem histórico? Escolha o curso e marque por nível o que você já
          cursou.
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
          <details
            open={markOpen}
            onToggle={(event) => setMarkOpen(event.currentTarget.open)}
            className="rounded-card border border-line bg-surface p-3"
          >
            <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-accent">
              Marcar o que já cursei
            </summary>
            <p className="text-sm text-ink-muted">
              Fica só neste aparelho. Toque no nível para marcar tudo de uma vez
              e desmarque o que não cursou.
            </p>
            {byLevel(mandatory).map(({ level, courses }) => {
              const all = courses.every((course) => fulfilled.has(course.code));
              return (
                <fieldset key={level ?? "none"} className="mt-3">
                  <legend className="flex w-full flex-wrap items-center justify-between gap-2">
                    <span className="font-bold">{levelName(level)}</span>
                    {level !== null && (
                      <button
                        type="button"
                        className="min-h-11 rounded-control bg-tint px-3 text-xs font-bold"
                        onClick={() => setPassed(courses, !all)}
                      >
                        {all
                          ? `Desmarcar o ${levelName(level)}`
                          : `Marcar o ${levelName(level)} inteiro`}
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
          </details>
          <section
            aria-label="Obrigatórias que faltam"
            className="space-y-3 rounded-card border border-line bg-surface p-4"
          >
            <h3 className="text-xl font-bold">
              Obrigatórias que faltam · {pendingCount}
            </h3>
            {notLoaded.length > 0 && (
              <p className="rounded-card bg-mid-soft p-3 text-sm text-mid">
                Faltam as turmas de {listOf(notLoaded)}: elas ainda não foram
                carregadas. Confira no SIGAA.
              </p>
            )}
            {pendingCount === 0 && (
              <p className="text-sm text-ink-muted">
                Nada falta nesta matriz com o que você marcou.
              </p>
            )}
            {pending.map(({ level, courses }) => (
              <div key={level ?? "none"}>
                <h4 className="text-sm font-bold">
                  {levelName(level)}
                  <span className="font-normal text-ink-muted">
                    {" "}
                    · {plural(courses.length, "disciplina", "disciplinas")}
                  </span>
                </h4>
                <ul>
                  {courses.map((course) => {
                    const offer = offerAt(course);
                    return (
                      <li
                        key={course.code}
                        className="flex items-center gap-3 border-b border-line py-2"
                      >
                        <span className="min-w-0 flex-1">
                          <span className="block text-[15px] font-semibold [overflow-wrap:anywhere]">
                            {nameOf(course)}
                          </span>
                          <span className="block text-sm text-ink-muted">
                            {course.code} · {course.hours} h ·{" "}
                            <Where offer={offer} where={whereOf(course.code)} />
                          </span>
                        </span>
                        {offer === "open" && (
                          <Choose
                            name={nameOf(course)}
                            on={wantedCodes.includes(course.code)}
                            onToggle={() => toggleWanted(course.code)}
                          />
                        )}
                      </li>
                    );
                  })}
                </ul>
              </div>
            ))}
            {elsewhere && (
              <button
                type="button"
                className="min-h-11 text-sm font-semibold text-accent"
                onClick={() => go("campus")}
              >
                Aceitar outro campus
              </button>
            )}
          </section>
          <details className="rounded-card border border-line bg-surface p-3">
            <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">
              Optativas do curso · {optional.length}
            </summary>
            <ul>
              {optional.map((course) => {
                const offer = offerAt(course);
                return (
                  <li
                    key={course.code}
                    className="flex items-center gap-3 border-b border-line py-1"
                  >
                    <label className="flex min-h-11 min-w-0 flex-1 items-center gap-3 text-sm">
                      <input
                        type="checkbox"
                        checked={fulfilled.has(course.code)}
                        onChange={(event) =>
                          setPassed([course], event.target.checked)
                        }
                      />
                      <span className="min-w-0 flex-1">
                        <span className="block font-semibold [overflow-wrap:anywhere]">
                          {nameOf(course)}
                        </span>
                        <span className="block text-ink-muted">
                          {course.code} · {course.hours} h ·{" "}
                          {fulfilled.has(course.code) ? (
                            (fulfilledBy(course) ?? "cursada")
                          ) : (
                            <Where offer={offer} where={whereOf(course.code)} />
                          )}
                        </span>
                      </span>
                    </label>
                    {offer === "open" && !fulfilled.has(course.code) && (
                      <Choose
                        name={nameOf(course)}
                        on={wantedCodes.includes(course.code)}
                        onToggle={() => toggleWanted(course.code)}
                      />
                    )}
                  </li>
                );
              })}
            </ul>
          </details>
          {wantedCodes.length === 0 && (
            <p id={guideHintId} className="text-sm text-ink-muted">
              {guideDisabledHint(remainingOffers)}
            </p>
          )}
          <div className="flex flex-wrap gap-3">
            <button
              type="button"
              className="primary w-full sm:w-auto"
              disabled={wantedCodes.length === 0}
              aria-describedby={
                wantedCodes.length === 0 ? guideHintId : undefined
              }
              onClick={() => go("guide")}
            >
              Seguir para o caminho guiado →
            </button>
            {request && (
              <button
                type="button"
                className="min-h-11 w-full rounded-control border border-line bg-surface px-4 text-sm font-semibold hover:bg-tint sm:w-auto"
                onClick={() => go("schedules")}
              >
                Ver as grades →
              </button>
            )}
          </div>
        </>
      )}
    </section>
  );
}
