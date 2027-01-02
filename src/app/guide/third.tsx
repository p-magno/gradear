import { type ReactNode, useEffect, useEffectEvent } from "react";
import { CRITERIA } from "../../criteria/criteria";
import { factsOf } from "../../criteria/facts";
import type { Candidate } from "../../engine/generate";
import type { Section } from "../../engine/section";
import {
  type Choice,
  choicesOf,
  splitCourses,
  timeLabel,
  weekEnd,
} from "../../guide/path";
import type { Step } from "../../guide/path";
import type { Question } from "../../guide/next-question";
import type { GuideCounts, PlannedSchedule } from "../../planner/plan";
import { DAY_NAMES, personName, plural } from "../../text/format";
import { scheduleKey } from "../planner/schedule-list";
import { type GridEvent, SETTLED, WeekGrid, spansOfSection } from "./week-grid";
import { Icon, Kicker, StepTitle, clock, link, primary, quiet } from "./ui";

const LETTER_COLORS: Record<string, string> = {
  A: "var(--accent)",
  B: "var(--other)",
  C: "var(--cat-3)",
  D: "var(--cat-5)",
};

/** Minutes of waiting in the week, on the scale of the criterion (ten hours at most). */
export function waitOf(picks: readonly Section[]): number {
  return Math.round((1 - CRITERIA.fewGaps.measure(factsOf(picks))) * 600);
}

/** The classes and the teachers at a time, so a student can tell the options apart. */
export function whoIn(sections: readonly Section[]): string {
  const classes = sections.map(({ id }) => id).join(", ");
  const teachers = [
    ...new Set(
      sections.flatMap(({ professors }) => professors.map(personName)),
    ),
  ];
  const shown = teachers.slice(0, 2).join(", ");
  const more = teachers.length > 2 ? ` e mais ${teachers.length - 2}` : "";
  return `${sections.length === 1 ? "Turma" : "Turmas"} ${classes}${
    shown ? ` · ${shown}${more}` : ""
  }`;
}

function bestOf(
  schedules: readonly PlannedSchedule[],
  course: string,
  sections: readonly Section[],
): PlannedSchedule | undefined {
  const ids = new Set(sections.map(({ id }) => id));
  return schedules.find(({ picks }) =>
    picks.some((p) => p.course === course && ids.has(p.id)),
  );
}

function titleOf(
  name: string,
  choices: readonly Choice[],
): { prompt: string; plain: boolean } {
  const timed = choices.filter((c) => c.letter);
  const plain =
    timed.length === 2 &&
    !choices.some((c) => c.others) &&
    timed.every((c) => timeLabel(c.sections).indexOf(",") < 0);
  if (!plain)
    return { prompt: `${name} · quais horários prefere?`, plain: false };
  const [a, b] = timed.map((c) => timeLabel(c.sections));
  const days = (label: string) => label.slice(0, label.lastIndexOf(" "));
  const hour = (label: string) => label.slice(label.lastIndexOf(" ") + 1);
  return days(a) === days(b)
    ? { prompt: `${name} às ${hour(a)} ou às ${hour(b)}?`, plain }
    : { prompt: `${name} · ${a} ou ${b}?`, plain };
}

/**
 * Question 3, "by time": one week with the other classes in grey and the Course in dispute
 * in color. Each side says how many Schedules it leaves and what the difference is in words.
 */
/** The classes of one schedule, each with the colour of its course. */
function eventsOf(
  picks: readonly Section[],
  short: ReadonlyMap<string, string>,
  colorOf: (course: string) => string,
): GridEvent[] {
  return picks.flatMap((section) =>
    spansOfSection(section).map(({ day, from, to }) => {
      const name = short.get(section.course) ?? section.course;
      return {
        key: `${section.course}-${day}-${from}`,
        day,
        from,
        to,
        label: name,
        course: section.course,
        sub: `T. ${section.id}`,
        color: colorOf(section.course),
        description: `${name}, ${DAY_NAMES[day]}, ${clock(from)} a ${clock(to)}, turma ${section.id}`,
      };
    }),
  );
}

/** Leads to the result as soon as it is on the screen. */
function Arrive({ onArrive }: { onArrive: () => void }) {
  const arrive = useEffectEvent(onArrive);
  useEffect(() => arrive(), []);
  return null;
}

function freeDays(picks: readonly Section[]): number[] {
  const used = new Set(picks.flatMap((s) => s.meetings.map((m) => m.day)));
  return [0, 1, 2, 3, 4, 5].filter((day) => !used.has(day));
}

export function ByTime({
  question,
  candidates,
  counts,
  none,
  failed,
  schedules,
  short,
  busy,
  complete,
  canUndo,
  switcher,
  onChoose,
  onUndo,
  onBack,
  onFinish,
  onList,
  colorOf,
  arrived,
}: {
  question: Question | null;
  candidates: readonly Candidate[];
  counts: GuideCounts;
  /** Why no schedule is left and how to go on, when it is because of the hours marked "Não posso". */
  none?: ReactNode;
  failed: boolean;
  schedules: readonly PlannedSchedule[];
  short: ReadonlyMap<string, string>;
  busy: boolean;
  complete: boolean;
  canUndo: boolean;
  switcher: ReactNode;
  onChoose: (step: Step) => void;
  onUndo: () => void;
  onBack: () => void;
  onFinish: (key: string) => void;
  onList: () => void;
  colorOf: (course: string) => string;
  /** The last answer left a single timetable: the path ends here. */
  arrived: boolean;
}) {
  const best = schedules.at(0);
  const over = !busy && !question && counts.left > 0 ? best : undefined;
  const nav = (
    <div className="action-bar flex flex-wrap items-center gap-2">
      <button
        type="button"
        onClick={onBack}
        aria-label="Voltar à pergunta 2"
        className={quiet}
      >
        <Icon name="left" />
      </button>
      <button
        type="button"
        onClick={onUndo}
        disabled={!canUndo || busy}
        className={quiet}
      >
        <Icon name="undo" />
        Desfazer
      </button>
      <span className="ml-auto" />
      {best && (
        <button
          type="button"
          onClick={() => onFinish(scheduleKey(best))}
          className={link}
        >
          Ficar com a melhor
          <Icon name="arrow" />
        </button>
      )}
    </div>
  );
  const head = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Kicker>Pergunta 3 de 3</Kicker>
      {switcher}
    </div>
  );
  if (busy) {
    return (
      <section className="space-y-3" aria-busy>
        {head}
        <StepTitle>Embaralhando as grades…</StepTitle>
        <p className="text-sm text-ink-muted" role="status">
          Procurando o que cabe com as suas escolhas.
        </p>
        <button
          type="button"
          onClick={onBack}
          aria-label="Voltar à pergunta 2"
          className={quiet}
        >
          <Icon name="left" />
        </button>
      </section>
    );
  }
  if (counts.left === 0 && (failed || !complete)) {
    return (
      <section className="space-y-3">
        {head}
        <StepTitle>Por horário</StepTitle>
        {none}
        {nav}
      </section>
    );
  }
  if (!question) {
    return (
      <section className="space-y-3">
        {head}
        <StepTitle>
          {counts.left === 0 ? "Nenhuma grade combina" : "Uma semana possível"}
        </StepTitle>
        {counts.left === 0 && none}
        <p className="text-sm text-ink-muted">
          {counts.left === 0 && !canUndo
            ? null
            : counts.left === 0
              ? `${none ? "Ou desfaça" : "Desfaça"} a última escolha ou volte à pergunta 2.`
              : "Todas as que restam têm os mesmos horários."}
        </p>
        {over && (
          <>
            {arrived && <Arrive onArrive={() => onFinish(scheduleKey(over))} />}
            <WeekGrid
              label="Semana da grade que sobrou"
              events={eventsOf(over.picks, short, colorOf)}
              end={weekEnd(over.picks)}
              free={freeDays(over.picks)}
            />
            <button
              type="button"
              onClick={() => onFinish(scheduleKey(over))}
              className={primary}
            >
              É esta
              <Icon name="arrow" />
            </button>
          </>
        )}
        {nav}
      </section>
    );
  }

  const name = short.get(question.course) ?? question.course;
  const choices = choicesOf(question);
  const timed = choices.filter((c) => c.letter);
  const { fixed, open } = splitCourses(candidates, counts, question.course);

  const events: GridEvent[] = [];
  for (const section of fixed) {
    for (const { day, from, to } of spansOfSection(section)) {
      events.push({
        key: `fixed-${section.course}-${day}-${from}`,
        day,
        from,
        to,
        label: short.get(section.course) ?? section.course,
        color: SETTLED,
        description: `${short.get(section.course)}, ${DAY_NAMES[day]}, já definida`,
      });
    }
  }
  const disputed = new Map<
    string,
    { letters: Choice[]; day: number; from: number; to: number }
  >();
  for (const choice of timed) {
    for (const section of choice.sections) {
      for (const { day, from, to } of spansOfSection(section)) {
        const key = `${day}-${from}-${to}`;
        const entry = disputed.get(key) ?? { letters: [], day, from, to };
        if (!entry.letters.includes(choice)) entry.letters.push(choice);
        disputed.set(key, entry);
      }
    }
  }
  for (const [key, { letters, day, from, to }] of disputed) {
    const shared = letters.length > 1;
    const first = letters[0];
    const tag = letters.map((c) => c.letter).join(" e ");
    events.push({
      key,
      day,
      from,
      to,
      label: name,
      sub: shared ? tag : first.letter,
      color: shared ? SETTLED : LETTER_COLORS[first.letter],
      outline: !shared,
      description: `${shared ? "Presente em " : "Escolher "}${tag}, ${name}, ${DAY_NAMES[day]}, ${clock(from)} a ${clock(to)}. ${letters.map((c) => whoIn(c.sections)).join("; ")}`,
      onPick: shared
        ? undefined
        : () =>
            onChoose({
              course: question.course,
              ids: first.sections.map((s) => s.id),
            }),
    });
  }
  const used = new Set(events.map((e) => e.day));
  const outside = choices.filter((c) => c.others);
  for (const section of [...open, ...outside.flatMap((c) => c.sections)])
    for (const { day } of spansOfSection(section)) used.add(day);
  const free = [0, 1, 2, 3, 4, 5].filter((d) => !used.has(d));
  const end = weekEnd([
    ...fixed,
    ...open,
    ...question.options.flatMap((o) => o.sections),
  ]);

  const { prompt, plain } = titleOf(name, choices);
  const bests = timed.map((c) =>
    bestOf(schedules, question.course, c.sections),
  );
  const label = (c: Choice) =>
    c.without
      ? `Sem ${name}`
      : c.others
        ? `Outros ${c.others} horários, fora da semana`
        : timeLabel(c.sections);
  let effect = "";
  const [first, second] = bests;
  if (first && second && timed[0] && timed[1]) {
    const diff = waitOf(first.picks) - waitOf(second.picks);
    const hours = (m: number) =>
      `${Math.floor(m / 60)}h${String(m % 60).padStart(2, "0")}`;
    effect = diff
      ? `${diff < 0 ? timed[0].letter : timed[1].letter} tem ${hours(Math.abs(diff))} a menos de espera.`
      : `As duas têm ${hours(waitOf(first.picks))} de espera.`;
  }

  return (
    <section className="space-y-3" aria-busy={busy}>
      {head}
      <StepTitle>{prompt}</StepTitle>
      <p className="text-sm text-ink-muted">
        {plain
          ? "Toque em um horário. Em cinza, as aulas já definidas."
          : "Cada cor reúne horários possíveis. Escolha um grupo para continuar."}
      </p>
      <WeekGrid
        label={`Semana com ${name} em disputa`}
        events={events}
        end={end}
        free={free}
      />
      <div className="grid gap-2 md:grid-cols-2 md:gap-3">
        {choices.map((c) => {
          const best =
            timed.indexOf(c) >= 0 ? bests[timed.indexOf(c)] : undefined;
          const color = c.letter ? LETTER_COLORS[c.letter] : "var(--same)";
          return (
            <button
              key={c.letter || "without"}
              type="button"
              disabled={busy}
              onClick={() =>
                onChoose({
                  course: question.course,
                  ids: c.sections.map((s) => s.id),
                })
              }
              style={{ "--c": color } as React.CSSProperties}
              className="flex min-h-14 items-center gap-2.5 rounded-card px-3 py-2 text-left text-ink shadow-[inset_0_0_0_1.5px_var(--c)] [background:color-mix(in_srgb,var(--c)_13%,var(--surface))] hover:brightness-95 disabled:bg-tint disabled:text-ink-muted"
            >
              {c.letter && (
                <span
                  aria-hidden
                  className="grid size-6 shrink-0 place-items-center rounded-full bg-[var(--c)] text-xs font-extrabold text-surface"
                >
                  {c.letter}
                </span>
              )}
              <span>
                <b className="block text-sm md:text-base">{label(c)}</b>
                <small className="block text-xs">
                  {plural(c.left, "grade", "grades")}
                  {best && ` · nota até ${Math.round(best.score)}`}
                </small>
                {!c.without && (
                  <small className="block text-xs text-ink-muted">
                    {whoIn(c.sections)}
                  </small>
                )}
              </span>
            </button>
          );
        })}
      </div>
      {effect && (
        <p className="text-sm text-ink-muted" role="status">
          <b className="text-ink">{effect}</b> Comparando a melhor grade de cada
          lado.
        </p>
      )}
      {!complete && (
        <p className="text-sm text-mid" role="status">
          A busca parou antes de ver tudo: pode haver mais grades do que as
          contadas.
        </p>
      )}
      <button type="button" onClick={onList} className={link}>
        <Icon name="list" />
        Ver a lista completa de grades
      </button>
      {nav}
    </section>
  );
}
