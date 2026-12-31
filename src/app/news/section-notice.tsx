"use client";

import { useEffect, useState } from "react";
import { SECTIONS_PAGE } from "../../adapters/unb/sigaa";
import { isFull } from "../../engine/section";
import type { ChangedSection, OpenedCourse } from "../../news/section-news";
import { brazilianDay } from "../../pwa/offline";
import { campusName, describeTimes, listOf, plural } from "../../text/format";
import { Want } from "../entry/still-to-take";
import { useWorkspace } from "../planner/workspace";
import {
  type SectionNewsState,
  useSectionNews,
  useSharedSectionNews,
} from "./use-section-news";

const BUTTON =
  "min-h-11 rounded-control border border-line-strong bg-surface px-3 font-semibold hover:bg-tint";
/** How many Sections of a Course, and how many Courses, are shown before "mais". */
const SECTIONS = 3;
const COURSES = 4;

function whatChanged({ was, now }: ChangedSection): string {
  switch (now.kind) {
    case "gone":
      return `Era ${was}. Não está mais na lista.`;
    case "moved":
      return `Era ${was}. Agora é ${now.times}.`;
    case "unplaced":
      return `Era ${was}. Continua na lista, mas sem o horário ou a carga horária, e não entra nas grades.`;
    case "renamed":
      return `O código parece ter mudado para ${now.code}. A turma e o horário são os mesmos.`;
  }
}

function Changed({ changed }: { changed: readonly ChangedSection[] }) {
  const { names } = useWorkspace();
  return (
    <div className="rounded-control bg-mid-soft p-3 text-mid">
      <h2 className="text-base font-bold">Mudou na sua grade</h2>
      <ul className="mt-1 space-y-2">
        {changed.map((section) => (
          <li key={`${section.course}-${section.id}`}>
            <b className="block [overflow-wrap:anywhere]">
              {names.get(section.course) ?? section.name}, turma {section.id}
            </b>
            {whatChanged(section)}
          </li>
        ))}
      </ul>
    </div>
  );
}

/** One Course with new Sections, and the way to have it in the search when it is not yet. */
function Opened({
  course: { code, countsFor, sections, placed },
  onLook,
}: {
  course: OpenedCourse;
  /** Goes to the screen where an equivalent is accepted. */
  onLook: (panel: "equivalents" | "courses") => void;
}) {
  const { names, choices, chooseWanted } = useWorkspace();
  const { wanted, alternatives } = choices;
  const nameOf = (c: string) => names.get(c) ?? c;
  const own = countsFor.has(code);
  const listed = (c: string) => wanted.some((w) => w.code === c);
  const accepted = alternatives.some((key) => key.split("+").includes(code));
  return (
    <li className="space-y-1">
      <b className="block [overflow-wrap:anywhere]">{nameOf(code)}</b>
      {[...countsFor].map(([root, ways]) => {
        if (root === code) return null;
        const together = ways.map((way) => listOf(way.map(nameOf)));
        const companions = together.includes("") ? "" : together.join(" ou ");
        return (
          <p key={root}>
            {code} conta como {nameOf(root)}
            {companions && `, junto com ${companions}`}.
          </p>
        );
      })}
      <ul className="text-ink-muted">
        {sections.slice(0, SECTIONS).map((section) => (
          <li key={section.id}>
            turma {section.id} · {describeTimes(section)} ·{" "}
            {campusName(section.campus)}
            {placed.includes(section.id) &&
              " · já existia e agora entra nas grades"}
            {isFull(section) && " · lotada"}
          </li>
        ))}
        {sections.length > SECTIONS && (
          <li>
            e mais {plural(sections.length - SECTIONS, "turma", "turmas")}
          </li>
        )}
      </ul>
      {own && !listed(code) && (
        <Want
          name={nameOf(code)}
          on={false}
          onToggle={() => chooseWanted([...wanted, { code, required: true }])}
        />
      )}
      {!own && !accepted && (
        <button
          type="button"
          className={BUTTON}
          onClick={() =>
            onLook(
              [...countsFor.keys()].some(listed) ? "equivalents" : "courses",
            )
          }
        >
          Ver e aceitar
        </button>
      )}
    </li>
  );
}

/**
 * What changed in the student's Sections since the last visit on this device (ADR 0063): first
 * what broke a saved schedule, then what opened. It stays until the student reads it.
 */
export function SectionNotice() {
  const shared = useSharedSectionNews();
  return shared ? (
    <SectionNoticeView {...shared} />
  ) : (
    <StandaloneSectionNotice />
  );
}

function StandaloneSectionNotice() {
  const visit = useSectionNews();
  const [away, setAway] = useState(false);
  return <SectionNoticeView {...visit} away={away} setAway={setAway} />;
}

function SectionNoticeView({
  news,
  celebrates,
  show,
  read,
  away,
  setAway,
}: SectionNewsState) {
  const { offering, choices, choose, go, title, request } = useWorkspace();
  const { changed, opened } = news;
  const visible = !away && changed.length + opened.length > 0;
  useEffect(() => {
    if (visible) show();
  }, [visible, show]);
  if (!visible) return null;
  const day = brazilianDay(offering.collectedAt);

  function done() {
    read();
    // The button leaves with the notice, and the keyboard would go back to the top of the page.
    title.current?.focus({ preventScroll: true });
  }
  function redo() {
    const lost = new Set(
      changed
        .filter(({ now }) => now.kind !== "moved")
        .map(({ course, id }) => `${course}-${id}`),
    );
    const { pinned, selected } = choices;
    done();
    choose({
      pinned: Object.fromEntries(
        Object.entries(pinned).filter((pin) => !lost.has(pin.join("-"))),
      ),
    });
    const broken = selected?.split("+").some((key) => lost.has(key));
    if (request) go("schedules", broken ? null : selected);
    else go("courses");
  }
  function look(panel: "equivalents" | "courses") {
    setAway(true);
    go(panel);
  }
  const rows = (courses: readonly OpenedCourse[]) => (
    <ul className="mt-1 space-y-3">
      {courses.map((course) => (
        <Opened key={course.code} course={course} onLook={look} />
      ))}
    </ul>
  );
  const more = opened.slice(COURSES);
  return (
    <section
      aria-label="O que mudou nas turmas"
      className="space-y-3 rounded-card border border-line-strong bg-surface p-3 text-sm"
    >
      {changed.length > 0 && <Changed changed={changed} />}
      {opened.length > 0 && (
        <div className="rounded-control bg-accent-soft p-3">
          <h2
            className={`text-base font-bold ${celebrates ? "motion-safe:animate-[arrive_200ms_ease-out]" : ""}`}
          >
            {celebrates ? (
              <>
                <span aria-hidden>ABRIU TURMA!</span>
                <span className="sr-only">Abriu turma!</span>
              </>
            ) : (
              "Abriu turma"
            )}
          </h2>
          {rows(opened.slice(0, COURSES))}
          {more.length > 0 && (
            <details className="mt-2">
              <summary className="min-h-11 cursor-pointer py-2 font-semibold">
                Mais {plural(more.length, "disciplina", "disciplinas")}
              </summary>
              {rows(more)}
            </details>
          )}
        </div>
      )}
      <p className="text-xs text-ink-muted">
        {day && `Lista do SIGAA lida em ${day} ou depois. `}Não é em tempo real:{" "}
        <a
          href={SECTIONS_PAGE}
          rel="noopener noreferrer"
          className="font-semibold underline"
        >
          confira no SIGAA
        </a>{" "}
        antes de decidir.
      </p>
      <div className="flex flex-wrap gap-2">
        <button type="button" className="primary" onClick={redo}>
          {request ? "Refazer as grades" : "Escolher disciplinas"}
        </button>
        <button type="button" className={BUTTON} onClick={done}>
          Entendi
        </button>
      </div>
    </section>
  );
}
