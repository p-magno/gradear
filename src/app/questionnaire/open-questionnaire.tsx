"use client";
import { type ReactNode, useId, useState } from "react";
import type { OfferedCourse } from "../../adapters/unb/offering";
import { termEnd } from "../../adapters/unb/terms";
import { type Subject, pairOf } from "../../questionnaire/eligible";
import { clearDraft, loadDraft } from "../../questionnaire/draft";
import { openTerms } from "../../questionnaire/open";
import { loadAsked, saveAsked } from "../../questionnaire/state";
import { personName } from "../../text/format";
import { CourseIcon } from "../icons/course-icon";
import { searchCourses } from "../planner/course-picker";
import { useTerm } from "../planner/use-term";
import { Questionnaire, primary } from "./questionnaire";

const SHOWN = 8;
const field =
  "mt-1 min-h-12 w-full rounded-control border border-line-strong bg-surface px-3";
const quiet =
  "min-h-11 rounded-control border border-line-strong px-3 text-sm font-semibold hover:bg-tint";

function professorsOf({ sections }: OfferedCourse): string[] {
  return [...new Set(sections.flatMap(({ professors }) => professors))].sort(
    (a, b) => a.localeCompare(b, "pt-BR"),
  );
}

/** The class a link brought after the #, when the data have it. */
function fromAddress(courses: readonly OfferedCourse[]) {
  const link = new URLSearchParams(window.location.hash.slice(1));
  const course = courses.find(({ code }) => code === link.get("disciplina"));
  const professor = link.get("docente") ?? "";
  return {
    course,
    professor:
      course && professorsOf(course).includes(professor) ? professor : "",
  };
}

const focusOnArrival = (title: HTMLElement | null) =>
  title?.focus({ preventScroll: true });

/** The title of a step takes the focus when a choice of the student brought it. */
function StepTitle({
  arrived,
  children,
}: {
  arrived: boolean;
  children: ReactNode;
}) {
  return (
    <h2
      ref={arrived ? focusOnArrival : undefined}
      tabIndex={-1}
      className="text-lg font-semibold outline-none"
    >
      {children}
    </h2>
  );
}

function CourseSearch({
  courses,
  upcoming,
  arrived,
  onPick,
}: {
  courses: readonly OfferedCourse[];
  upcoming: string;
  arrived: boolean;
  onPick: (course: OfferedCourse) => void;
}) {
  const [query, setQuery] = useState("");
  const id = useId();
  const found = searchCourses(courses, query);
  const more = found.length - SHOWN;
  return (
    <>
      <StepTitle arrived={arrived}>Qual foi a disciplina?</StepTitle>
      <label htmlFor={id} className="mt-2 block text-sm font-semibold">
        Busque pelo nome ou pelo código
      </label>
      <input
        id={id}
        type="search"
        autoComplete="off"
        value={query}
        onChange={(event) => setQuery(event.target.value)}
        placeholder="Estruturas de Dados, FGA0146…"
        className={`${field} placeholder:text-ink-faint`}
      />
      {found.length > 0 && (
        <ul className="mt-2 divide-y divide-line rounded-control border border-line">
          {found.slice(0, SHOWN).map((course) => (
            <li key={course.code}>
              <button
                type="button"
                onClick={() => onPick(course)}
                className="flex min-h-11 w-full items-center gap-2 px-3 py-2 text-left hover:bg-accent-soft"
              >
                <CourseIcon code={course.code} className="size-7" />
                <span className="font-mono text-xs text-ink-muted">
                  {course.code}
                </span>
                <span className="min-w-0 flex-1 text-sm wrap-anywhere">
                  {course.name}
                </span>
              </button>
            </li>
          ))}
        </ul>
      )}
      <p role="status" className="mt-2 text-sm text-ink-muted">
        {query.trim() !== "" &&
          found.length === 0 &&
          `Nenhuma disciplina com docente definido em ${upcoming} tem esse nome ou código.`}
        {more > 0 && `Mais ${more}: escreva um pouco mais para achar.`}
      </p>
    </>
  );
}

/** An answer that was left before sending, kept on this device (ADR 0059). */
function Unfinished({
  subject: { name, professor, term },
  onResume,
  onErase,
}: {
  subject: Subject;
  onResume: () => void;
  onErase: () => void;
}) {
  return (
    <section
      aria-label="Rascunho"
      className="mb-6 rounded-card border border-line-strong p-4"
    >
      <p>
        Você começou a contar de {name}, com {personName(professor)}, em {term}.
        O rascunho está só neste aparelho.
      </p>
      <div className="mt-3 flex flex-wrap gap-2">
        <button type="button" onClick={onResume} className={primary}>
          Continuar de onde parei
        </button>
        <button type="button" onClick={onErase} className={quiet}>
          Apagar rascunho
        </button>
      </div>
    </section>
  );
}

function Choice({
  courses,
  upcoming,
}: {
  courses: readonly OfferedCourse[];
  upcoming: string;
}) {
  const [asked, setAsked] = useState(loadAsked);
  const [terms] = useState(() => openTerms(new Date(), termEnd));
  const [{ course, professor: picked }, setPair] = useState(() =>
    fromAddress(courses),
  );
  const [term, setTerm] = useState(terms[0]);
  const [draft, setDraft] = useState(loadDraft);
  const [talking, setTalking] = useState<Subject>();
  const [arrived, setArrived] = useState(false);
  const id = useId();
  const answered = (name: string) =>
    !!course &&
    asked.answered.includes(pairOf({ course: course.code, professor: name }));
  const professor = answered(picked) ? "" : picked;

  const left = draft && courses.find(({ code }) => code === draft.course);
  const unfinished =
    draft &&
    left &&
    professorsOf(left).includes(draft.professor) &&
    terms.includes(draft.term) &&
    !asked.answered.includes(pairOf(draft))
      ? { ...draft, name: left.name }
      : null;

  function resume({ professor, term, ...subject }: Subject) {
    setPair({ course: left ?? undefined, professor });
    setTerm(term);
    setTalking({ ...subject, professor, term });
  }
  function pick(next?: OfferedCourse) {
    setPair({ course: next, professor: "" });
    setArrived(true);
  }
  if (talking) {
    const stop = () => {
      setAsked(loadAsked());
      setDraft(loadDraft());
      setTalking(undefined);
      setArrived(true);
    };
    return (
      <>
        <p className="text-ink-muted">
          Você está contando de {talking.name}, com{" "}
          {personName(talking.professor)}, em {talking.term}.
        </p>
        <Questionnaire
          item={talking}
          origin="open"
          others={courses.length}
          onSent={() => {
            const current = loadAsked();
            const next = {
              ...current,
              answered: [...current.answered, pairOf(talking)],
            };
            saveAsked(next);
            setAsked(next);
            pick();
          }}
          onNext={stop}
          onBack={stop}
          onEnd={stop}
        />
      </>
    );
  }
  if (!course) {
    return (
      <>
        {unfinished && (
          <Unfinished
            subject={unfinished}
            onResume={() => resume(unfinished)}
            onErase={() => {
              clearDraft();
              setDraft(null);
            }}
          />
        )}
        <CourseSearch
          courses={courses}
          upcoming={upcoming}
          arrived={arrived}
          onPick={pick}
        />
      </>
    );
  }
  return (
    <form
      onSubmit={(event) => {
        event.preventDefault();
        setTalking({ course: course.code, name: course.name, professor, term });
      }}
    >
      <StepTitle arrived={arrived}>
        {course.name}{" "}
        <span className="font-mono text-xs font-normal text-ink-muted">
          {course.code}
        </span>
      </StepTitle>
      <button type="button" onClick={() => pick()} className={`mt-2 ${quiet}`}>
        Trocar de disciplina
      </button>
      <label htmlFor={`${id}-who`} className="mt-4 block text-sm font-semibold">
        Quem deu a aula?
      </label>
      <select
        id={`${id}-who`}
        aria-describedby={`${id}-note`}
        required
        value={professor}
        onChange={(event) => setPair({ course, professor: event.target.value })}
        className={field}
      >
        <option value="">Escolha</option>
        {professorsOf(course).map((name) => {
          const again = answered(name);
          return (
            <option key={name} value={name} disabled={again}>
              {personName(name)}
              {again && " (já avaliado neste aparelho)"}
            </option>
          );
        })}
      </select>
      <p id={`${id}-note`} className="mt-1 text-xs text-ink-muted">
        Só aparece quem tem turma em {upcoming}. É uma resposta por docente e
        disciplina em cada aparelho.
      </p>
      <label
        htmlFor={`${id}-when`}
        className="mt-4 block text-sm font-semibold"
      >
        Em que período?
      </label>
      <select
        id={`${id}-when`}
        required
        value={term}
        onChange={(event) => setTerm(event.target.value)}
        className={field}
      >
        <option value="">Escolha</option>
        {terms.map((one) => (
          <option key={one}>{one}</option>
        ))}
      </select>
      <button type="submit" className={`mt-5 ${primary}`}>
        Responder as 10 perguntas
      </button>
    </form>
  );
}

/** Anyone may tell how the classes were, with no transcript behind the answer (ADR 0055). */
export function OpenQuestionnaire() {
  const state = useTerm();
  return (
    <section className="mt-6">
      {state.status === "loading" && (
        <p role="status">Carregando as disciplinas…</p>
      )}
      {state.status === "failed" && (
        <p
          role="alert"
          className="rounded-card border border-bad bg-bad-soft p-4 text-bad"
        >
          Não foi possível carregar as disciplinas. Confira a internet e
          recarregue a página.
        </p>
      )}
      {state.status === "ready" && (
        <Choice
          courses={state.offering.courses.filter(
            (course) => professorsOf(course).length > 0,
          )}
          upcoming={state.offering.term}
        />
      )}
    </section>
  );
}
