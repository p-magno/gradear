"use client";

import { useState } from "react";
import { AVALIAUNB } from "../../adapters/unb/reviews";
import type { Candidate } from "../../engine/generate";
import type { Section } from "../../engine/section";
import {
  type ProfessorChoices,
  type Stance,
  marked,
} from "../../planner/professors";
import { describeTimes, personName, plural } from "../../text/format";
import { CourseIcon } from "../icons/course-icon";
import { LinkNotice } from "./link-notice";
import { useWorkspace } from "../planner/workspace";
import { dealAgain } from "../guide/session";
import { shortOpinion } from "../ratings/describe";
import { OpinionSources } from "../ratings/professor-reviews";
import { glance } from "../ratings/summary";

/** The shortcut marks who is rated at least this much, in percent, as the screen rounds it. */
const HIGH = 80;
const STANCES: readonly (readonly [Stance | null, string])[] = [
  ["want", "Quero"],
  [null, "Tanto faz"],
  ["avoid", "Evitar"],
];
const TONES: Record<Stance, string> = {
  want: "bg-good-soft",
  avoid: "bg-mid-soft",
};

const professorsOf = (sections: readonly Section[]) => [
  ...new Set(sections.flatMap(({ professors }) => professors)),
];
/** Sections still without a Professor: they are a way of their own around who is avoided. */
const openOf = (sections: readonly Section[]) =>
  sections.filter(({ professors }) => professors.length === 0).length;

function canChoose({ sections }: Pick<Candidate, "sections">): boolean {
  const names = professorsOf(sections).length;
  return names > 1 || (names === 1 && openOf(sections) > 0);
}

/** Whether the step has anything to ask. */
export function hasChoice(
  candidates: readonly Pick<Candidate, "sections">[] | undefined,
): boolean {
  return !!candidates?.some(canChoose);
}

function Professor({
  course,
  name,
  sections,
}: {
  course: string;
  name: string;
  sections: readonly Section[];
}) {
  const { choices, choose, reviews, reviewsPublished } = useWorkspace();
  const { professors } = choices;
  const stance = professors[course]?.[name] ?? null;
  const said = reviewsPublished ? glance(reviews.opinions(course, name)) : [];
  return (
    <li
      className={`rounded-control border border-line p-3 text-sm ${stance ? TONES[stance] : ""}`}
    >
      <p className="flex flex-wrap items-baseline justify-between gap-x-3">
        <b className="font-semibold">{personName(name)}</b>
        {reviewsPublished && (
          <span className="text-xs text-ink-muted tabular-nums">
            {shortOpinion(reviews, course, name)}
          </span>
        )}
      </p>
      {said.map(({ text, aspect, stance: side, source }) => (
        <p key={`${aspect}|${side}|${text}`} className="mt-0.5 leading-snug">
          “{text.charAt(0).toUpperCase() + text.slice(1).replace(/\.$/, "")}”
          {source && (
            <span className="text-xs text-ink-muted"> {AVALIAUNB}</span>
          )}
        </p>
      ))}
      <p className="mt-0.5 text-xs text-ink-muted">
        {sections
          .filter(({ professors: who }) => who.includes(name))
          .map((section) => `T${section.id} ${describeTimes(section)}`)
          .join(" · ")}
      </p>
      <div
        role="group"
        aria-label={personName(name)}
        className="mt-2 grid grid-cols-3 gap-1 rounded-control bg-tint p-[3px]"
      >
        {STANCES.map(([value, label]) => (
          <button
            key={label}
            type="button"
            aria-pressed={stance === value}
            onClick={() => {
              if (stance === value) return;
              choose({ professors: marked(professors, course, name, value) });
              dealAgain();
            }}
            className={`min-h-11 rounded-[9px] text-[13px] font-semibold ${
              stance === value
                ? "bg-surface text-accent shadow-sm"
                : "text-ink-muted"
            }`}
          >
            {label}
          </button>
        ))}
      </div>
    </li>
  );
}

function Course({ code, sections }: Pick<Candidate, "code" | "sections">) {
  const { names, looks, choices, reviews, reviewsPublished } = useWorkspace();
  const { professors } = choices;
  const stances = professors[code] ?? {};
  const everyone = professorsOf(sections);
  const open = openOf(sections);
  const known = (name: string) =>
    reviewsPublished &&
    (reviews.ratings.has(name) ||
      reviews.of(code, name).length > 0 ||
      reviews.opinions(code, name).length > 0);
  const told = everyone
    .filter(known)
    .sort(
      (a, b) =>
        reviews.opinions(code, b).length - reviews.opinions(code, a).length,
    );
  const silent = everyone.filter((name) => !known(name));
  /** Only when the step opens: closing it by hand is not undone by the next choice. */
  const [startsOpen] = useState(
    () => told.length === 0 || silent.some((name) => stances[name]),
  );
  const list = (who: readonly string[]) => (
    <ul className="grid gap-2 md:grid-cols-2">
      {who.map((name) => (
        <Professor key={name} course={code} name={name} sections={sections} />
      ))}
    </ul>
  );
  // Whoever was marked can be unmarked, even when nobody else is left.
  const choose =
    canChoose({ sections }) || everyone.some((name) => stances[name]);
  return (
    <section
      aria-label={names.get(code) ?? code}
      className="space-y-2 rounded-card border border-line p-3"
    >
      <h3 className="flex items-center gap-2 font-bold">
        <CourseIcon
          code={code}
          color={`var(--cat-${looks.get(code)?.color ?? 7})`}
          className="size-8"
        />
        {names.get(code) ?? code}
      </h3>
      {!choose && (
        <p className="text-sm text-ink-muted">
          {sections.length === 0
            ? "Sem turma nos horários em que você pode."
            : everyone.length === 0
              ? "Docente a definir."
              : `Só ${personName(everyone[0])}: nada a escolher.`}
        </p>
      )}
      {choose && told.length > 0 && list(told)}
      {choose && silent.length > 0 && (
        <details open={startsOpen}>
          <summary className="flex min-h-11 cursor-pointer items-center text-sm font-semibold text-accent">
            {told.length > 0
              ? `Mais ${silent.length} ainda sem avaliação`
              : plural(silent.length, "docente", "docentes")}
          </summary>
          {list(silent)}
        </details>
      )}
      {choose && open > 0 && (
        <p className="text-sm text-ink-muted">
          {plural(open, "turma", "turmas")} com docente a definir{" "}
          {open === 1 ? "conta" : "contam"} como “tanto faz”.
        </p>
      )}
      {choose &&
        open === 0 &&
        everyone.every((name) => stances[name] === "avoid") && (
          <p className="rounded-control bg-mid-soft p-3 text-sm text-mid">
            Você evitou todos os docentes desta disciplina. As grades com ela
            ficam por último, com um aviso.
          </p>
        )}
    </section>
  );
}

/** The optional step between "Quero pegar" and "Achar a grade" (ADR 0053). */
export function ProfessorsPanel() {
  const { request, choices, choose, reviews, reviewsPublished, go, title } =
    useWorkspace();
  const { professors } = choices;
  const candidates = request?.candidates ?? [];
  const heading = (
    <h2
      id="panel-title"
      ref={title}
      tabIndex={-1}
      className="text-[21px] leading-tight font-bold tracking-tight lg:text-2xl"
    >
      Tem preferência de docente?
    </h2>
  );
  if (candidates.length === 0) {
    return (
      <section className="space-y-3">
        {heading}
        <p className="text-ink-muted">
          Escolha ao menos uma disciplina para ver quem dá as turmas.
        </p>
        <button type="button" className="primary" onClick={() => go("courses")}>
          Escolher disciplinas
        </button>
      </section>
    );
  }
  const shown = candidates.flatMap(({ code, sections }) =>
    professorsOf(sections).map((name) => ({
      code,
      name,
      stance: professors[code]?.[name],
    })),
  );
  const count = (stance: Stance) =>
    shown.filter((one) => one.stance === stance).length;
  const [want, avoid] = [count("want"), count("avoid")];
  const high = shown.filter(({ name, stance }) => {
    const rating = reviews.ratings.get(name);
    return !stance && rating && Math.round(rating.value * 100) >= HIGH;
  });
  function change(next: ProfessorChoices) {
    choose({ professors: next });
    dealAgain();
  }
  function wantHigh() {
    const next: Record<string, Record<string, Stance>> = { ...professors };
    for (const { code, name } of high) {
      next[code] = { ...next[code], [name]: "want" };
    }
    change(next);
  }
  const chosen = want + avoid > 0;
  const quiet =
    "min-h-11 rounded-control border border-line-strong px-3 text-sm font-semibold hover:bg-tint";
  return (
    <section className="space-y-4">
      <div>
        {heading}
        <p className="mt-1 text-sm text-ink-muted">
          Opcional. Quem você quer vem primeiro, e quem você evita fica por
          último. A nota não muda.
        </p>
        <LinkNotice professors={professors} />
      </div>
      <div className="flex flex-wrap gap-2">
        {reviewsPublished && high.length > 0 && (
          <button type="button" className={quiet} onClick={wantHigh}>
            Marcar “Quero” em quem tem nota {HIGH}% ou mais
          </button>
        )}
        {Object.keys(professors).length > 0 && (
          <button type="button" className={quiet} onClick={() => change({})}>
            Limpar escolhas
          </button>
        )}
      </div>
      {candidates.map(({ code, sections }) => (
        <Course key={code} code={code} sections={sections} />
      ))}
      {reviewsPublished && (
        <OpinionSources
          opinions={shown.flatMap(({ code, name }) =>
            glance(reviews.opinions(code, name)),
          )}
        />
      )}
      <div className="action-bar sticky bottom-0 z-5 flex items-center gap-3 border-t border-line bg-surface py-3 md:-bottom-9">
        <b role="status" className="mr-auto text-sm">
          {chosen ? `${want} quero · ${avoid} evitar` : ""}
        </b>
        <button type="button" className="primary" onClick={() => go("guide")}>
          {chosen ? "Achar minha grade →" : "Pular este passo →"}
        </button>
      </div>
    </section>
  );
}
