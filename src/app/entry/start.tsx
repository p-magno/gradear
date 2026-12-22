"use client";

import { type CSSProperties, useMemo, useState } from "react";
import { DAY_NAMES, listOf, plural, spansOf } from "../../text/format";
import type { PlannedSchedule } from "../../planner/plan";
import {
  PdfButton,
  ReadingStatus,
  useTranscriptFile,
} from "../planner/transcript-panel";
import { ScoreBreakdown } from "../planner/score";
import { scheduleKey } from "../planner/schedule-list";
import { useWorkspace } from "../planner/workspace";
import { useTour } from "../tour/use-tour";
import { exampleWeek } from "./example-week";

const DAY_LETTERS = ["S", "T", "Q", "Q", "S", "S"];

function Ring({ score }: { score: number }) {
  const shown = Math.round(score);
  return (
    <span
      aria-hidden
      className="grid size-12 shrink-0 place-items-center rounded-full text-lg font-extrabold tracking-tighter tabular-nums"
      style={{
        background: `radial-gradient(closest-side, var(--surface) 79%, transparent 81%), conic-gradient(var(--accent) ${shown}%, var(--line) 0)`,
      }}
    >
      {shown}
    </span>
  );
}

function minutes(clock: string): number {
  const [hours, mins] = clock.split(":").map(Number);
  return hours * 60 + mins;
}

/** The week in small: a column for each day, a row for each block of the day that is used. */
function Mini({ picks }: { picks: PlannedSchedule["picks"] }) {
  const cells = picks.flatMap((section, i) =>
    section.meetings.map(({ day, block }) => ({
      day,
      block,
      color: (i % 7) + 1,
    })),
  );
  const first = Math.min(...cells.map((c) => c.block));
  const last = Math.max(...cells.map((c) => c.block));
  const rows = Array.from({ length: last - first + 1 }, (_, i) => first + i);
  return (
    <div
      role="img"
      aria-label={`Semana de exemplo com ${plural(picks.length, "disciplina", "disciplinas")}`}
      className="grid grid-cols-6 gap-1 text-center text-xs text-ink-muted sm:gap-1.5"
    >
      {DAY_LETTERS.map((letter, day) => (
        <span key={DAY_NAMES[day]}>{letter}</span>
      ))}
      {rows.flatMap((block) =>
        DAY_LETTERS.map((_, day) => {
          const hit = cells.find((c) => c.day === day && c.block === block);
          return (
            <i
              key={`${block}-${day}`}
              className="h-3 rounded-[4px] bg-tint sm:h-3.5"
              style={
                hit
                  ? ({ background: `var(--cat-${hit.color})` } as CSSProperties)
                  : undefined
              }
            />
          );
        }),
      )}
    </div>
  );
}

function waiting(picks: PlannedSchedule["picks"]): number {
  const byDay = new Map<number, ReturnType<typeof spansOf>>();
  for (const span of spansOf(picks.flatMap((p) => p.meetings))) {
    byDay.set(span.day, [...(byDay.get(span.day) ?? []), span]);
  }
  let total = 0;
  for (const spans of byDay.values()) {
    spans.sort((a, b) => a.first - b.first);
    for (let i = 1; i < spans.length; i += 1) {
      total += Math.max(
        0,
        minutes(spans[i].starts) - minutes(spans[i - 1].ends),
      );
    }
  }
  return total;
}

function hoursAndMinutes(total: number): string {
  const hours = Math.floor(total / 60);
  const rest = Math.round(total % 60);
  return rest ? `${hours}h${String(rest).padStart(2, "0")}` : `${hours}h`;
}

function freeDays(picks: PlannedSchedule["picks"]): string {
  const used = new Set(picks.flatMap((p) => p.meetings.map((m) => m.day)));
  const free = DAY_NAMES.map((name, day) => [name, day] as const)
    .filter(([, day]) => !used.has(day))
    .map(([name]) => name.slice(0, 3));
  return free.length ? `Folga · ${listOf(free)}` : "Sem dia livre";
}

/** The first screen (#103): the transcript or a search, with a possible week in view. */
export function Start() {
  const {
    offering,
    sample,
    choices,
    choose,
    record,
    saveRecord,
    go,
    title,
    open,
  } = useWorkspace();
  const { reading, load } = useTranscriptFile(saveRecord);
  const tour = useTour();
  const [showScore, setShowScore] = useState(false);
  const offered = new Set(offering.courses.map(({ code }) => code));
  const pending = record.pending.filter(
    (code) => !record.passed.includes(code) && offered.has(code),
  );
  const wantedCodes = choices.wanted.map(({ code }) => code);
  /** What the student ticked in the list: nothing comes from the transcript on its own. */
  const [picked, setPicked] = useState<ReadonlySet<string>>(new Set());
  const marked = pending.filter(
    (code) => !wantedCodes.includes(code) && picked.has(code),
  );
  const names = new Map([
    ...Object.entries(record.names),
    ...offering.courses.map(({ code, name }) => [code, name] as const),
  ]);

  const example = useMemo(
    () =>
      open ??
      exampleWeek(
        offering,
        choices.campuses,
        [...picked].filter((code) => !record.passed.includes(code)),
      ),
    [offering, choices.campuses, open, record, picked],
  );
  const own = !!open;

  function showWeek() {
    if (!example) return;
    if (own) return go("week", scheduleKey(example));
    // The example only fills an empty list; the student's own choices are never replaced.
    if (wantedCodes.length > 0) return go("courses");
    choose({
      wanted: example.picks.map(({ course }) => ({
        code: course,
        required: true,
      })),
    });
    go("week", scheduleKey(example));
  }
  function guide() {
    choose({
      wanted: [
        ...choices.wanted,
        ...marked.map((code) => ({ code, required: false })),
      ],
    });
    go("guide");
  }

  return (
    <section className="grid items-center gap-6 lg:grid-cols-2 lg:gap-10 lg:pt-6">
      <div className="space-y-4">
        <p className="text-xs font-bold tracking-wider text-accent uppercase">
          Matrícula · {offering.term}
        </p>
        <h2
          id="panel-title"
          ref={title}
          tabIndex={-1}
          className="text-[39px] leading-[1.03] font-bold tracking-[-0.065em] lg:text-[clamp(42px,4vw,62px)]"
        >
          Quais disciplinas você quer cursar?
        </h2>
        <p className="text-[15px] leading-relaxed text-ink-muted lg:text-[17px]">
          Abra seu histórico da UnB ou escolha as disciplinas por nome.
        </p>
        <div className="grid gap-3">
          <PdfButton label="Abrir PDF do histórico" primary onFile={load} />
          <p className="flex items-center gap-2 text-sm text-ink-muted">
            <svg
              aria-hidden
              viewBox="0 0 24 24"
              className="size-4 shrink-0 fill-none stroke-current stroke-2"
            >
              <path d="M6 11h12v9H6zM8 11V8a4 4 0 0 1 8 0v3" />
            </svg>
            O PDF é lido no aparelho e nunca é enviado.
          </p>
          <ReadingStatus reading={reading} />
          <button
            type="button"
            onClick={() => go("courses")}
            className="min-h-11 rounded-control border border-line bg-surface px-4 text-sm font-semibold hover:bg-tint"
          >
            Buscar disciplinas
          </button>
          <button
            type="button"
            onClick={() => go("degree")}
            className="min-h-11 rounded-control border border-line bg-surface px-4 text-sm font-semibold hover:bg-tint"
          >
            Escolher meu curso
            {(choices.curriculum ?? record.curriculum) &&
              ` (${choices.curriculum ?? record.curriculum})`}
          </button>
          <button
            type="button"
            onClick={() => go("history")}
            className="min-h-11 text-sm font-semibold text-accent"
          >
            Marcar o que já cursei
          </button>
          {!tour.on && (
            <button
              type="button"
              onClick={tour.start}
              className="min-h-11 rounded-control bg-accent-soft px-4 text-sm font-semibold text-accent"
            >
              Primeira vez aqui? Conheça o site em 6 passos
            </button>
          )}
        </div>
        {pending.length > 0 && (
          <fieldset className="space-y-2 rounded-card border border-line bg-surface p-4">
            <legend className="px-1 text-sm font-bold">
              Faltam {plural(pending.length, "disciplina", "disciplinas")} com
              turma em {offering.term}
            </legend>
            <ul>
              {pending.map((code) => (
                <li key={code}>
                  <label className="flex min-h-11 items-center gap-3 border-b border-line text-sm">
                    <input
                      type="checkbox"
                      checked={wantedCodes.includes(code) || picked.has(code)}
                      disabled={wantedCodes.includes(code)}
                      onChange={() =>
                        setPicked((now) => {
                          const next = new Set(now);
                          if (!next.delete(code)) next.add(code);
                          return next;
                        })
                      }
                    />
                    <span className="min-w-0 flex-1 [overflow-wrap:anywhere]">
                      {names.get(code) ?? code}
                    </span>
                    <span className="text-xs text-ink-muted">{code}</span>
                  </label>
                </li>
              ))}
            </ul>
            <button
              type="button"
              className="min-h-11 text-sm font-semibold text-accent"
              onClick={() => setPicked(new Set(pending))}
            >
              Marcar todas
            </button>
            <button
              type="button"
              className="primary w-full"
              disabled={marked.length === 0 && wantedCodes.length === 0}
              onClick={guide}
            >
              Seguir para o caminho guiado →
            </button>
          </fieldset>
        )}
        {pending.length === 0 && wantedCodes.length > 0 && (
          <button type="button" className="primary w-full" onClick={guide}>
            Seguir para o caminho guiado →
          </button>
        )}
      </div>
      {example && (
        <div className="overflow-hidden rounded-[18px] border border-line bg-surface shadow-(--shadow-window)">
          <div
            aria-hidden
            className="h-20 bg-cover bg-[position:center_64%] sm:h-36"
            style={{ backgroundImage: "var(--scenery)" }}
          />
          <div className="space-y-4 p-3 sm:p-5">
            <div className="flex items-center justify-between gap-3">
              <div>
                <h3 className="text-xl font-bold">Uma semana possível</h3>
                {!own && sample && (
                  <span className="mt-1 inline-block rounded-full border border-dashed border-line-strong px-2 text-xs font-medium text-ink-muted">
                    exemplo
                  </span>
                )}
                <p className="text-sm text-ink-muted">
                  {plural(example.picks.length, "disciplina", "disciplinas")} ·
                  Sem conflitos
                  {!own && !sample && " · escolhidas por nós, só para você ver"}
                </p>
              </div>
              <Ring score={example.score} />
            </div>
            <Mini picks={example.picks} />
            <p className="flex flex-wrap gap-x-4 gap-y-1 text-sm">
              <span>{freeDays(example.picks)}</span>
              <span>
                {waiting(example.picks) > 0
                  ? `${hoursAndMinutes(waiting(example.picks))} de espera`
                  : "Sem espera entre aulas"}
              </span>
            </p>
            <details
              open={showScore}
              onToggle={(event) => setShowScore(event.currentTarget.open)}
            >
              <summary className="min-h-11 cursor-pointer py-2 text-sm font-semibold text-accent">
                Ver a nota do exemplo
              </summary>
              <ScoreBreakdown parts={example.parts} />
            </details>
            <button
              type="button"
              onClick={showWeek}
              className="min-h-11 w-full rounded-control border border-line bg-surface text-sm font-semibold hover:bg-tint"
            >
              {own || wantedCodes.length === 0
                ? "Ver esta semana →"
                : "Ver minhas disciplinas →"}
            </button>
          </div>
        </div>
      )}
    </section>
  );
}
