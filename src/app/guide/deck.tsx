import {
  type KeyboardEvent,
  type PointerEvent,
  type ReactNode,
  useRef,
  useState,
} from "react";
import type { PlannedSchedule } from "../../planner/plan";
import { listOf, plural } from "../../text/format";
import { scheduleKey } from "../planner/schedule-list";
import { AvoidedNotice } from "../professors/avoided-notice";
import type { Deck as DeckState } from "./session";
import { weekEnd } from "../../guide/path";
import {
  type GridEvent,
  MiniWeek,
  SETTLED,
  WeekGrid,
  spansOfSection,
} from "./week-grid";
import { waitOf } from "./third";
import { DeckPriorities } from "./deck-priorities";
import type { Context, CriterionId } from "../../criteria/criteria";
import type { Tier } from "../../scoring/weights";
import {
  Icon,
  Kicker,
  Ring,
  StepTitle,
  clock,
  link,
  primary,
  quiet,
} from "./ui";

const TABS = [
  ["said", "Docentes"],
  ["weights", "Pesos e nota"],
] as const;
const FAR = 64;
const DAYS = ["seg", "ter", "qua", "qui", "sex"];

function stats(schedule: PlannedSchedule) {
  const busy = new Set(
    schedule.picks.flatMap((s) => s.meetings.map((m) => m.day)),
  );
  const free = DAYS.filter((_, d) => !busy.has(d));
  const wait = waitOf(schedule.picks);
  return `${free.length ? `Folga · ${listOf(free)}` : "Aulas todos os dias"} · ${
    wait
      ? `Espera ${Math.floor(wait / 60)}h${String(wait % 60).padStart(2, "0")}`
      : "Sem espera"
  }`;
}

/**
 * Question 3, "deck": a card is a whole week, the best first. Right keeps it, left discards it;
 * the buttons and the arrow keys do the same. From the second card on, what changed lights up.
 * The priorities stay beside the deck: a new weight deals it again, and the kept weeks stay.
 */
export function DeckView({
  pool,
  found,
  state,
  kept,
  short,
  colorOf,
  switcher,
  opinions,
  told,
  avoided,
  preference,
  busy,
  dealing,
  complete,
  tiers,
  context,
  onTiers,
  onKeep,
  onPass,
  onUndo,
  onRestart,
  onShowKept,
  onBack,
  onFinish,
  onList,
}: {
  pool: readonly PlannedSchedule[];
  found: number;
  state: DeckState;
  /** The weeks the student kept, also the ones that are no longer among the best. */
  kept: readonly PlannedSchedule[];
  short: ReadonlyMap<string, string>;
  colorOf: (course: string) => string;
  switcher: ReactNode;
  /** What the students say of the Professors of a week. */
  opinions: (
    picks: PlannedSchedule["picks"],
    changed: readonly string[],
  ) => ReactNode;
  /** How many Professors of a week somebody has told something about. */
  told: (picks: PlannedSchedule["picks"]) => number;
  /** Who the student avoids and is in the week. */
  avoided: (picks: PlannedSchedule["picks"]) => readonly string[];
  /** The way to the step that chooses the Professors. */
  preference: ReactNode;
  busy: boolean;
  /** A new weight is being applied: the old cards stay, and cannot be judged. */
  dealing: boolean;
  complete: boolean;
  tiers: Readonly<Record<CriterionId, Tier>>;
  context: Context;
  onTiers: (tiers: Readonly<Record<CriterionId, Tier>>) => void;
  onKeep: () => void;
  onPass: () => void;
  onUndo: () => void;
  onRestart: () => void;
  onShowKept: () => void;
  onBack: () => void;
  onFinish: (key: string) => void;
  onList: () => void;
}) {
  const { index } = state;
  const card = pool[index];
  const previous = pool[index - 1];
  const [tab, setTab] = useState<"said" | "weights">("said");
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const about = useRef<HTMLElement>(null);
  const start = useRef<{ x: number; y: number; card: string } | null>(null);

  const nameOf = (schedule: PlannedSchedule) => {
    const at = pool.findIndex((s) => scheduleKey(s) === scheduleKey(schedule));
    return at < 0 ? "Grade guardada" : `Grade #${at + 1}`;
  };

  const head = (
    <div className="flex flex-wrap items-center justify-between gap-2">
      <Kicker>Pergunta 3 de 3</Kicker>
      {switcher}
    </div>
  );
  const undo = (
    <>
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
        disabled={state.history.length === 0}
        aria-label="Desfazer"
        className={quiet}
      >
        <Icon name="undo" />
        <span className="max-sm:sr-only">Desfazer</span>
      </button>
    </>
  );

  if (busy) {
    return (
      <section className="space-y-3" aria-busy>
        {head}
        <StepTitle>Contando as grades…</StepTitle>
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
  if (!card) {
    return (
      <section className="space-y-3">
        {head}
        <StepTitle>
          {kept.length
            ? "Qual você quer levar?"
            : "Você descartou todas as cartas."}
        </StepTitle>
        <p className="text-sm text-ink-muted">
          {kept.length
            ? "Escolha uma das semanas que guardou."
            : "Você pode desfazer a última decisão ou recomeçar o baralho."}
        </p>
        <div className="flex flex-wrap items-center gap-2">
          {undo}
          <button type="button" onClick={onRestart} className={quiet}>
            Recomeçar
          </button>
          {kept.length > 0 && (
            <button type="button" onClick={onShowKept} className={quiet}>
              Ver, comparar ou tirar
            </button>
          )}
        </div>
        <ul className="space-y-2">
          {kept.map((s) => (
            <li key={scheduleKey(s)}>
              <button
                type="button"
                onClick={() => onFinish(scheduleKey(s))}
                className="grid w-full grid-cols-[6rem_1fr] items-center gap-3 rounded-card border border-line bg-surface p-3 text-left hover:bg-surface-2"
              >
                <MiniWeek
                  picks={s.picks}
                  colorOf={colorOf}
                  label={`Semana da ${nameOf(s)}`}
                />
                <span>
                  <b className="block">
                    {nameOf(s)} · nota {Math.round(s.score)}
                  </b>
                  <small className="text-ink-muted">{stats(s)}</small>
                </span>
              </button>
            </li>
          ))}
        </ul>
        <button type="button" onClick={onList} className={link}>
          <Icon name="list" />
          Ver a lista completa de grades
        </button>
      </section>
    );
  }

  const unchanged = (section: PlannedSchedule["picks"][number]) =>
    previous?.picks.some(
      (p) => p.course === section.course && p.id === section.id,
    ) ?? false;
  const events: GridEvent[] = card.picks.flatMap((section) =>
    spansOfSection(section).map(({ day, from, to }) => {
      const same = unchanged(section);
      const name = short.get(section.course) ?? section.course;
      return {
        key: `${section.course}-${day}-${from}`,
        day,
        from,
        to,
        label: name,
        // "nova" is said above the cards and beside them: here it would not fit.
        sub: `T. ${section.id}`,
        course: section.course,
        color: same ? SETTLED : colorOf(section.course),
        outline: !!previous && !same,
        description: `${name}, ${["segunda", "terça", "quarta", "quinta", "sexta", "sábado"][day]}, ${clock(from)} a ${clock(to)}, turma ${section.id}${same || !previous ? "" : ", turma nova"}`,
      };
    }),
  );
  const changed = previous
    ? card.picks.filter((s) => !unchanged(s)).map((s) => s.course)
    : [];
  const changes = changed.map((course) => short.get(course) ?? course);
  const end = weekEnd(pool.flatMap(({ picks }) => picks));
  const used = new Set(card.picks.flatMap((s) => s.meetings.map((m) => m.day)));
  const free = [0, 1, 2, 3, 4, 5].filter((d) => !used.has(d));

  const isKept = kept.some((s) => scheduleKey(s) === scheduleKey(card));
  /** The next two weeks: their edges on a phone, two whole cards of a hand on a wide screen. */
  const behind = pool.slice(index + 1, index + 3);
  function release(event: PointerEvent) {
    const from = start.current;
    start.current = null;
    setDrag(null);
    // The card may have changed under the finger, with a new weight.
    if (!from || dealing || from.card !== scheduleKey(card)) return;
    const dx = event.clientX - from.x;
    const dy = event.clientY - from.y;
    if (Math.abs(dx) > FAR && Math.abs(dx) > Math.abs(dy)) {
      if (dx > 0) onKeep();
      else onPass();
    }
  }
  function key(event: KeyboardEvent) {
    // The opinions open over the card: their keys are not for the deck.
    const over =
      event.target instanceof Element && event.target.closest("dialog");
    if (dealing || over) return;
    if (event.key === "ArrowRight") {
      event.preventDefault();
      onKeep();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      onPass();
    }
  }

  return (
    <section className="space-y-3" aria-busy={dealing}>
      {head}
      <div className="flex items-baseline justify-between gap-2">
        <StepTitle>Você guardaria esta semana?</StepTitle>
        <b className="shrink-0 text-sm text-ink-muted tabular-nums">
          {index + 1} de {pool.length}
        </b>
      </div>
      <p className="text-sm text-ink-muted" role="status">
        {dealing ? (
          "Reordenando o baralho com as suas prioridades…"
        ) : previous ? (
          `Mudou · ${changes.join(", ") || "só a ordem"}.`
        ) : (
          <>
            Deslize para guardar (→) ou descartar (←)
            <span className="hidden pointer-fine:inline">
              , ou use as setas do teclado
            </span>
            .
          </>
        )}
        {!complete &&
          " A busca parou antes de ver tudo: pode haver mais grades do que as contadas."}
        {found > pool.length &&
          ` Mostrando as ${pool.length} melhores de ${found.toLocaleString("pt-BR")}.`}
      </p>
      <div className="grid items-start gap-4 xl:grid-cols-[minmax(0,1fr)_19rem]">
        <div
          role="group"
          tabIndex={0}
          aria-label="Baralho de semanas"
          data-tour="deck"
          onKeyDown={key}
          onPointerDown={(e) => {
            // A button on the card is pressed, not dragged.
            if (dealing || (e.target as Element).closest("button, dialog"))
              return;
            start.current = {
              x: e.clientX,
              y: e.clientY,
              card: scheduleKey(card),
            };
            e.currentTarget.setPointerCapture?.(e.pointerId);
          }}
          onPointerMove={(e) => {
            const from = start.current;
            if (from) setDrag({ x: e.clientX - from.x, y: e.clientY - from.y });
          }}
          onPointerUp={release}
          onPointerCancel={() => {
            start.current = null;
            setDrag(null);
          }}
          className="relative isolate touch-pan-y select-none rounded-card md:mx-8 lg:mx-0 lg:px-22 lg:py-3 xl:max-[85rem]:px-12"
        >
          {behind.map((next, i) => (
            <div
              key={scheduleKey(next)}
              aria-hidden
              inert
              data-testid="behind"
              className={`absolute inset-x-0 inset-y-2 overflow-hidden rounded-card border border-line bg-surface p-2 opacity-70 md:p-4 lg:inset-x-22 lg:inset-y-5 xl:max-[85rem]:inset-x-12 lg:border-line-strong lg:p-2 lg:opacity-100 lg:shadow-(--shadow-lift) ${
                i === 0
                  ? "-z-10 rotate-2 md:rotate-4 lg:translate-x-20 lg:rotate-6 xl:translate-x-14 xl:rotate-4 xl:max-[85rem]:translate-x-8"
                  : "-z-20 -rotate-2 md:-rotate-4 lg:-translate-x-20 lg:-rotate-6 xl:-translate-x-14 xl:-rotate-4 xl:max-[85rem]:-translate-x-8"
              }`}
            >
              <p
                className={`mb-2 hidden flex-col text-xs font-bold lg:flex ${i === 0 ? "items-end" : "items-start"}`}
              >
                <span>#{index + 2 + i}</span>
                <span className="text-ink-muted">
                  nota {Math.round(next.score)}
                </span>
              </p>
              <MiniWeek picks={next.picks} colorOf={colorOf} label="" />
            </div>
          ))}
          <div
            className="rounded-card border border-line bg-surface p-2 shadow-(--shadow-lift) [rotate:var(--tilt)] motion-reduce:[rotate:0deg] md:p-4"
            style={{
              translate: drag ? `${drag.x}px 0` : undefined,
              ["--tilt" as string]: drag
                ? `${Math.max(-8, Math.min(8, drag.x / 20))}deg`
                : "0deg",
            }}
          >
            <div className="mb-2 flex flex-wrap items-center justify-between gap-2">
              <span className="flex items-center gap-2">
                <Ring score={card.score} size={38} />
                <strong>Grade #{index + 1}</strong>
                {isKept && (
                  <span className="text-xs font-semibold text-accent">
                    Guardada
                  </span>
                )}
              </span>
              <small className="text-ink-muted">{stats(card)}</small>
            </div>
            <AvoidedNotice names={avoided(card.picks)} />
            {told(card.picks) > 0 && (
              <button
                type="button"
                onClick={() => {
                  setTab("said");
                  about.current?.scrollIntoView?.({ block: "start" });
                }}
                className="mb-2 min-h-11 w-full rounded-control bg-accent-soft px-3 text-left text-[13px] font-semibold text-accent xl:hidden"
              >
                {plural(
                  told(card.picks),
                  "docente com opinião",
                  "docentes com opinião",
                )}
                : ver o que dizem ↓
              </button>
            )}
            <WeekGrid
              label={`Semana da grade ${index + 1}`}
              events={events}
              end={end}
              free={free}
              short
            />
          </div>
        </div>
        <aside
          ref={about}
          aria-label="Sobre esta semana"
          className="relative z-1 min-w-0 scroll-mt-4 space-y-3"
        >
          <div className="flex rounded-card bg-tint p-[3px]">
            {TABS.map(([id, label]) => (
              <button
                key={id}
                type="button"
                aria-pressed={tab === id}
                onClick={() => setTab(id)}
                className={`min-h-11 flex-1 rounded-[9px] px-3 text-[13px] font-semibold md:min-h-9 ${
                  tab === id
                    ? "bg-surface text-accent shadow-sm"
                    : "text-ink-muted"
                }`}
              >
                {label}
              </button>
            ))}
          </div>
          <div hidden={tab !== "said"} className="space-y-3">
            {opinions(card.picks, changed)}
            {preference}
          </div>
          <div hidden={tab !== "weights"}>
            <DeckPriorities
              tiers={tiers}
              context={context}
              dealing={dealing}
              parts={card.parts}
              score={card.score}
              onTiers={onTiers}
            />
          </div>
        </aside>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <button type="button" onClick={onShowKept} className={quiet}>
          <Icon name="heart" />
          {plural(kept.length, "guardada", "guardadas")}
        </button>
        <button
          type="button"
          disabled={dealing}
          onClick={() => onFinish(scheduleKey(card))}
          className={link}
        >
          Ficar com esta
          <Icon name="arrow" />
        </button>
      </div>
      <button type="button" onClick={onList} className={link}>
        <Icon name="list" />
        Ver a lista completa de grades
      </button>
      <div className="action-bar sticky bottom-0 z-5 flex items-center gap-2 border-t border-line bg-surface py-3 md:-bottom-9">
        {undo}
        <span className="ml-auto" />
        <button
          type="button"
          onClick={onPass}
          disabled={dealing}
          className={quiet}
        >
          <span className="max-sm:hidden">
            <Icon name="close" />
          </span>
          Descartar
        </button>
        <button
          type="button"
          onClick={onKeep}
          disabled={dealing}
          className={primary}
        >
          <Icon name="heart" />
          Guardar
        </button>
      </div>
    </section>
  );
}
