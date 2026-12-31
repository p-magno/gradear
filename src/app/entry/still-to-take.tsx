import { useId, useMemo, useState } from "react";
import { inCampuses } from "../../adapters/unb/campus";
import { COURSES_PAGE, SECTIONS_PAGE } from "../../adapters/unb/sigaa";
import { isActivity } from "../../curriculum/activity";
import { type Offer, offerOf } from "../../curriculum/progress";
import type { Curriculum, CurriculumCourse } from "../../curriculum/read";
import { opensOf } from "../../curriculum/unlocks";
import {
  type Alternative,
  offeredAlternatives,
} from "../../equivalents/alternatives";
import { brazilianDay } from "../../pwa/offline";
import { campusName, listOf, plural } from "../../text/format";
import { PrerequisiteNotice } from "../planner/prerequisite-notice";
import { CourseChangeBadge } from "../news/section-badge";
import { useCurricula } from "../planner/use-curricula";
import { useWorkspace } from "../planner/workspace";
import { EquivalentItem, checkOf } from "./equivalents-panel";
import { semesterName, useDegree } from "./use-degree";
import { versionName } from "./version-name";

const CARD = "rounded-card border border-line bg-surface p-4";
const NONE: readonly Curriculum[] = [];
/** How many semesters come open: the next ones to take. */
const OPEN_SEMESTERS = 2;

export function Want({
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
      aria-label={`Quero pegar ${name}`}
      onClick={onToggle}
      className={`min-h-11 shrink-0 rounded-control px-3 text-xs font-bold ${on ? "bg-accent text-on-accent" : "border border-line bg-tint"}`}
    >
      {on ? "✓ Na lista" : "Quero pegar"}
    </button>
  );
}

/** How many mandatory courses wait for this one; a touch names them (ADR 0045). */
function OpensOthers({ code, name }: { code: string; name: string }) {
  const { locked, names, degree } = useWorkspace();
  const [shown, setShown] = useState(false);
  const id = useId();
  const { now, later } = opensOf(code, locked);
  const total = now.length + later.length;
  if (total === 0) return null;
  const nameOf = (c: string) =>
    names.get(c) ?? degree?.courses.find((d) => d.code === c)?.name ?? c;
  const line = (told: string, codes: readonly string[]) =>
    codes.length > 0 && (
      <span className="block pb-1">
        <b>{told}</b> {listOf(codes.map(nameOf))}
      </span>
    );
  const count = `Abre ${plural(total, "disciplina", "disciplinas")}`;
  return (
    <>
      <button
        type="button"
        aria-expanded={shown}
        aria-controls={id}
        aria-label={`${count}: ${name}`}
        onClick={() => setShown(!shown)}
        className="min-h-11 text-left text-xs font-semibold text-accent md:min-h-6"
      >
        {count} <span aria-hidden="true">{shown ? "▴" : "▾"}</span>
      </button>
      <span id={id} hidden={!shown} className="block text-xs text-ink-muted">
        {shown && line("Abre já:", now)}
        {shown && line("Vem depois, com outras no caminho:", later)}
      </span>
    </>
  );
}

type Row = Pick<CurriculumCourse, "code" | "name"> & { hours?: number };

/** By code of a course nobody offers: what has Sections and counts as it. */
type Equivalents = ReadonlyMap<string, readonly Alternative[]>;

/** Without a Section of its own, but another course that counts as it has one (ADR 0062). */
function Replaceable({
  course,
  alternatives,
}: {
  course: Row;
  alternatives: readonly Alternative[];
}) {
  const {
    offering,
    catalog,
    names,
    choices,
    record,
    accept,
    reject,
    chooseWanted,
  } = useWorkspace();
  const { wanted, campuses } = choices;
  const { code } = course;
  const name = names.get(code) ?? course.name;
  const nameOf = (c: string) => (c === code ? name : (names.get(c) ?? c));
  const checked = catalog.courses.get(code)?.equivalencesCheckedAt;
  const since = brazilianDay(catalog.source?.equivalencesAt ?? "");
  const listed = wanted.map((w) => w.code);
  /** Undoes "Aceitar" of this row, without taking from another course what it lives off. */
  const takeBack = (alternative: Alternative) => {
    const { key, countsFor } = alternative;
    const rest = choices.alternatives.filter((k) => k !== key);
    if (alternatives.some((each) => rest.includes(each.key))) {
      reject(alternative);
      return;
    }
    const needed = countsFor.some((c) => {
      const own = offering.courses.find((each) => each.code === c);
      return (
        c !== code &&
        listed.includes(c) &&
        inCampuses(own?.sections ?? [], campuses).length === 0
      );
    });
    chooseWanted(
      wanted.filter((w) => w.code !== code),
      needed ? choices.alternatives : rest,
    );
  };
  return (
    <li className="py-2">
      <span className="block text-[15px] font-semibold [overflow-wrap:anywhere]">
        {name}
      </span>
      <span className="block text-xs text-ink-muted">
        {code} · sem turma em {offering.term}
      </span>
      <OpensOthers code={code} name={name} />
      <p className="pb-1 text-xs text-ink-muted">
        Conta como ela
        {!checked && since && `, pela lista da UnB de ${since}`}:
      </p>
      <ul className="border-l-4 border-line pl-3 text-sm">
        {alternatives.map((alternative) => {
          const where = alternative.courses.flatMap((c) =>
            c.campuses.map(({ campus }) => ({ campus })),
          );
          return (
            <EquivalentItem
              key={alternative.key}
              alternative={alternative}
              check={checkOf(alternative.countsFor, catalog.courses)}
              // Accepted in the row of another course, it was not touched for this one yet.
              on={
                listed.includes(code) &&
                choices.alternatives.includes(alternative.key)
              }
              travel={
                inCampuses(where, campuses).length > 0
                  ? []
                  : [...new Set(where.map(({ campus }) => campus))]
              }
              haveTranscript={
                record.passed.length > 0 || record.pending.length > 0
              }
              nameOf={nameOf}
              listed={listed}
              heading="h4"
              onAccept={() => accept(alternative, code)}
              onReject={() => takeBack(alternative)}
            />
          );
        })}
      </ul>
    </li>
  );
}

/**
 * What "sem turma" means, once for the whole screen: the day of the list, that a Section may
 * still open, and that the equivalences nobody checked come from an old file (ADR 0062).
 */
function WithoutSection({ codes }: { codes: readonly string[] }) {
  const { offering, catalog } = useWorkspace();
  if (codes.length === 0) return null;
  const day = brazilianDay(offering.collectedAt);
  const since = brazilianDay(catalog.source?.equivalencesAt ?? "");
  const unchecked = codes.some(
    (code) => !catalog.courses.get(code)?.equivalencesCheckedAt,
  );
  const link = (href: string, text: string) => (
    <a
      href={href}
      rel="noopener noreferrer"
      className="font-semibold underline"
    >
      {text}
    </a>
  );
  return (
    <div className="space-y-2 rounded-card bg-mid-soft p-3 text-sm text-mid">
      <p>
        As turmas vêm da lista do SIGAA{day && ` de ${day}`}, e outras podem
        abrir depois: {link(SECTIONS_PAGE, "confira as turmas no SIGAA")}.
      </p>
      {unchecked && since && (
        <p>
          As equivalências que ainda não conferimos no SIGAA são de uma lista da
          UnB de {since} e podem ter mudado:{" "}
          {link(
            COURSES_PAGE,
            "veja no SIGAA se outra disciplina é aceita no lugar",
          )}
          .
        </p>
      )}
    </div>
  );
}

/** The courses with a Section to choose; the ones without take a single line under them. */
function Courses({
  courses,
  offerAt,
  equivalents,
}: {
  courses: readonly Row[];
  offerAt: (course: Row) => Offer;
  equivalents: Equivalents;
}) {
  const {
    offering,
    changes,
    names,
    choices,
    chooseWanted,
    catalog,
    completed,
    locked,
  } = useWorkspace();
  const { wanted } = choices;
  const nameOf = ({ code, name }: Row) => names.get(code) ?? name;
  /** Without a Section there is no row to touch: the number goes beside the name. */
  const nameAndOpens = (row: Row) => {
    const { now, later } = opensOf(row.code, locked);
    const total = now.length + later.length;
    return total > 0 ? `${nameOf(row)} (abre ${total})` : nameOf(row);
  };
  const byCode = useMemo(
    () => new Map(offering.courses.map((c) => [c.code, c])),
    [offering],
  );
  const offers = courses.map(offerAt);
  const at = (offer: Offer) => courses.filter((_, i) => offers[i] === offer);
  const day = brazilianDay(offering.collectedAt);
  const toggle = (code: string) =>
    chooseWanted(
      wanted.some((w) => w.code === code)
        ? wanted.filter((w) => w.code !== code)
        : [...wanted, { code, required: true }],
    );
  const quiet = (list: readonly Row[], told: string) =>
    list.length > 0 && (
      <p className="py-2 text-sm text-ink-muted">
        {told}: {listOf(list.map(nameAndOpens))}.
      </p>
    );
  return (
    <>
      <ul className="divide-y divide-line">
        {at("open").map((course) => {
          const visibleSections = inCampuses(
            byCode.get(course.code)?.sections ?? [],
            choices.campuses,
          );
          const sections = visibleSections.length;
          return (
            <li key={course.code} className="flex items-center gap-3 py-2">
              <span className="min-w-0 flex-1">
                <span className="block text-[15px] font-semibold [overflow-wrap:anywhere]">
                  {nameOf(course)}
                </span>
                <span className="flex flex-wrap items-center gap-x-1.5 gap-y-0.5 text-xs text-ink-muted">
                  <span>
                    {course.code} · {plural(sections, "turma", "turmas")}
                  </span>
                  <CourseChangeBadge
                    changes={changes}
                    course={course.code}
                    sectionIds={visibleSections.map(({ id }) => id)}
                  />
                </span>
                {/* Without a transcript everything would be "missing": then nothing is said. */}
                {completed && (
                  <PrerequisiteNotice
                    code={course.code}
                    catalog={catalog}
                    courses={byCode}
                    completed={completed}
                  />
                )}
                <OpensOthers code={course.code} name={nameOf(course)} />
              </span>
              <Want
                name={nameOf(course)}
                on={wanted.some((w) => w.code === course.code)}
                onToggle={() => toggle(course.code)}
              />
            </li>
          );
        })}
        {at("none").map((course) => {
          const alternatives = equivalents.get(course.code);
          return (
            alternatives && (
              <Replaceable
                key={course.code}
                course={course}
                alternatives={alternatives}
              />
            )
          );
        })}
      </ul>
      {at("other-campus").map((course) => (
        <p key={course.code} className="py-1 text-sm text-ink-muted">
          {nameAndOpens(course)}: turma só em{" "}
          {listOf(
            [
              ...new Set(
                (byCode.get(course.code)?.sections ?? []).map((s) => s.campus),
              ),
            ].map(campusName),
          )}
        </p>
      ))}
      {quiet(
        at("none").filter(({ code }) => !equivalents.has(code)),
        `Sem turma em ${offering.term}${day ? `, na lista de ${day}` : ""}`,
      )}
      {quiet(
        [...at("not-loaded"), ...at("unknown")],
        "Ainda não sabemos se tem turma (confira no SIGAA)",
      )}
    </>
  );
}

/** Final project, internship and extension: no class to fit in the week. */
function OutOfTheWeek({ courses }: { courses: readonly string[] }) {
  if (courses.length === 0) return null;
  return (
    <details className="rounded-card border border-dashed border-line-strong p-4">
      <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold">
        Fora da grade de horários · {courses.length}
      </summary>
      <p className="text-sm text-ink-muted">
        TCC, estágio e extensão não abrem turma: você combina com quem orienta,
        e a matrícula é pedida à coordenação do curso. Por isso não entram na
        sua semana.
      </p>
      <ul className="mt-2 list-disc pl-5 text-sm">
        {courses.map((name) => (
          <li key={name}>{name}</li>
        ))}
      </ul>
    </details>
  );
}

/**
 * What is left of the degree, semester by semester, to choose for this Term (ADR 0043). What was
 * already passed is said on another screen, so the two are never mixed.
 */
export function StillToTake() {
  const { go, record, offering, choices, names, catalog, completed, direct } =
    useWorkspace();
  const state = useCurricula();
  const { degrees, active, pending, offered, offerAt, fulfilled, nameOf } =
    useDegree(state.status === "ready" ? state.curricula : NONE);
  const { wanted, campuses } = choices;
  const equivalents = useMemo<Equivalents>(() => {
    const codes = new Set([
      ...pending.flatMap(({ courses }) => courses.map(({ code }) => code)),
      ...record.pending,
    ]);
    const context = {
      catalog,
      offering,
      completed,
      direct,
      wanted: [
        ...new Set([...wanted.map(({ code }) => code), ...record.pending]),
      ],
    };
    return new Map(
      [...codes].flatMap((code) => {
        if (offered.get(code)?.sections.length) return [];
        const found = offeredAlternatives(code, context, campuses);
        return found.length > 0 ? [[code, found] as const] : [];
      }),
    );
  }, [
    pending,
    record.pending,
    catalog,
    offering,
    completed,
    direct,
    wanted,
    campuses,
    offered,
  ]);
  if (state.status === "loading") {
    return (
      <p role="status" className={`${CARD} text-sm text-ink-muted`}>
        Carregando o que falta no seu curso…
      </p>
    );
  }
  if (!active) {
    // The transcript names what is missing even when its Curriculum is not in the data.
    const left = record.pending.filter((c) => !record.passed.includes(c));
    if (left.length > 0) {
      const rows = left.map((code) => ({
        code,
        name: names.get(code) ?? code,
      }));
      const curricula = state.status === "ready" ? state.curricula : NONE;
      const known = new Map(
        curricula.flatMap(({ courses }) =>
          courses
            .filter(({ code }) => left.includes(code))
            .map((course) => [course.code, course] as const),
        ),
      );
      // Without a Curriculum that names its unit, a missing course is only something we do not know.
      const at = ({ code, name }: Row) => {
        const course = known.get(code);
        return course
          ? offerAt(course)
          : offerOf(
              code,
              offered,
              choices.campuses,
              "unknown",
              isActivity(name),
            );
      };
      return (
        <section aria-label="Falta no seu curso" className="space-y-3">
          <WithoutSection
            codes={rows
              .filter((row) => at(row) === "none")
              .map(({ code }) => code)
              .filter((code) => !equivalents.has(code))}
          />
          <div className={CARD}>
            <h3 className="text-lg font-bold">Falta no seu curso</h3>
            <Courses courses={rows} offerAt={at} equivalents={equivalents} />
          </div>
          <OutOfTheWeek
            courses={rows
              .filter((row) => at(row) === "activity")
              .map(({ name }) => name)}
          />
        </section>
      );
    }
    return (
      <section aria-label="Falta no seu curso" className={CARD}>
        <h3 className="text-lg font-bold">
          Quer ver o que falta no seu curso?
        </h3>
        <p className="text-sm text-ink-muted">
          Diga o curso e o que já cursou, e as disciplinas aparecem aqui por
          semestre.
        </p>
        <button
          type="button"
          onClick={() => go("start")}
          className="mt-3 min-h-11 rounded-control border border-line px-4 text-sm font-semibold hover:bg-tint"
        >
          Dizer o que já cursei
        </button>
      </section>
    );
  }
  const versions =
    degrees.find(({ name }) => name === active.degree)?.versions ?? [];
  const semesters = pending
    .map(({ level, courses }) => ({
      level,
      courses: courses.filter((c) => offerAt(c) !== "activity"),
    }))
    .filter(({ courses }) => courses.length > 0);
  const activities = pending.flatMap(({ courses }) =>
    courses.filter((c) => offerAt(c) === "activity").map(nameOf),
  );
  const optional = active.courses.filter(
    (c) => !c.mandatory && !fulfilled.has(c.code) && offerAt(c) === "open",
  );
  const elsewhere = semesters.some(({ courses }) =>
    courses.some((c) => offerAt(c) === "other-campus"),
  );
  const openCount = (courses: readonly CurriculumCourse[]) =>
    courses.filter((c) => offerAt(c) === "open").length;
  const replaceable = (courses: readonly CurriculumCourse[]) =>
    courses.filter(
      (c) =>
        offerAt(c) === "none" &&
        // What was already taken fulfils the course: there is nothing to take for it.
        equivalents.get(c.code)?.some(({ passed }) => !passed),
    ).length;
  const wantedHere = (courses: readonly CurriculumCourse[]) =>
    courses.filter((c) => choices.wanted.some((w) => w.code === c.code)).length;
  const first = new Set(
    semesters
      .filter(({ courses }) => openCount(courses) + replaceable(courses) > 0)
      .slice(0, OPEN_SEMESTERS)
      .map(({ level }) => level),
  );
  return (
    <section aria-label="Falta no seu curso" className="space-y-3">
      <div>
        <h3 className="text-lg font-bold">Falta no seu curso</h3>
        <p className="text-sm text-ink-muted">
          Obrigatórias de {active.degree} ({versionName(active, versions)}), no
          semestre em que o curso sugere cada uma.
        </p>
        {state.status === "ready" && state.sample && (
          <span className="mt-1 inline-block rounded-full border border-dashed border-line-strong px-2 text-xs font-medium text-ink-muted">
            matrizes de exemplo
          </span>
        )}
        {active.confidence === "unconfirmed" && (
          <p className="mt-2 rounded-card bg-mid-soft p-3 text-sm text-mid">
            Currículo não confirmado: esta lista pode não bater com o SIGAA.
            Confira lá antes de decidir.
          </p>
        )}
      </div>
      <WithoutSection
        codes={semesters
          .flatMap(({ courses }) => courses)
          .filter((c) => offerAt(c) === "none" && !equivalents.has(c.code))
          .map(({ code }) => code)}
      />
      {semesters.map(({ level, courses }) => (
        <details
          key={level ?? "none"}
          open={first.has(level) || undefined}
          className="rounded-card border border-line bg-surface px-4 py-2"
        >
          <summary className="min-h-11 cursor-pointer py-2 font-bold">
            {semesterName(level)}
            <span className="text-sm font-normal text-ink-muted">
              {" "}
              · {openCount(courses)} com turma
              {replaceable(courses) > 0 &&
                ` · ${replaceable(courses)} com equivalente`}
              {wantedHere(courses) > 0 && ` · ${wantedHere(courses)} na lista`}
            </span>
          </summary>
          <Courses
            courses={courses}
            offerAt={(c) => offerAt(c as CurriculumCourse)}
            equivalents={equivalents}
          />
        </details>
      ))}
      {semesters.length === 0 && (
        <p className={`${CARD} text-sm`}>
          Nenhuma obrigatória falta com o que você marcou.
        </p>
      )}
      {elsewhere && (
        <button
          type="button"
          className="min-h-11 text-sm font-semibold text-accent"
          onClick={() => go("campus")}
        >
          Aceitar turmas de outro campus
        </button>
      )}
      {optional.length > 0 && (
        <details className="rounded-card border border-line bg-surface px-4 py-2">
          <summary className="min-h-11 cursor-pointer py-2 font-bold">
            Optativas do curso
            <span className="text-sm font-normal text-ink-muted">
              {" "}
              · {optional.length} com turma
            </span>
          </summary>
          <Courses
            courses={optional}
            offerAt={() => "open"}
            equivalents={equivalents}
          />
        </details>
      )}
      <OutOfTheWeek courses={activities} />
      <button
        type="button"
        className="min-h-11 text-sm font-semibold text-accent"
        onClick={() => go("degree")}
      >
        Corrigir o curso ou o que já cursei
      </button>
    </section>
  );
}
