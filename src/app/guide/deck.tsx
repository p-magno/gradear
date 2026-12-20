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
 * Question 3, "deck": a card is a whole week, the best first. Right keeps it, left passes it;
 * the buttons and the arrow keys do the same. From the second card on, what changed lights up.
 */
export function DeckView({
  pool,
  found,
  state,
  short,
  colorOf,
  switcher,
  busy,
  complete,
  onKeep,
  onPass,
  onUndo,
  onRestart,
  onBack,
  onFinish,
  onList,
}: {
  pool: readonly PlannedSchedule[];
  found: number;
  state: DeckState;
  short: ReadonlyMap<string, string>;
  colorOf: (course: string) => string;
  switcher: ReactNode;
  busy: boolean;
  complete: boolean;
  onKeep: () => void;
  onPass: () => void;
  onUndo: () => void;
  onRestart: () => void;
  onBack: () => void;
  onFinish: (key: string) => void;
  onList: () => void;
}) {
  const { index, saved } = state;
  const card = pool[index];
  const previous = pool[index - 1];
  const [drag, setDrag] = useState<{ x: number; y: number } | null>(null);
  const start = useRef<{ x: number; y: number } | null>(null);
  const kept = saved.flatMap(
    (key) => pool.find((s) => scheduleKey(s) === key) ?? [],
  );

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
            : "Você passou todas as cartas."}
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
                  label={`Semana da grade ${pool.indexOf(s) + 1}`}
                />
                <span>
                  <b className="block">
                    Grade #{pool.indexOf(s) + 1} · nota {Math.round(s.score)}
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
        sub: same || !previous ? `T. ${section.id}` : `T. ${section.id} · nova`,
        color: same ? SETTLED : colorOf(section.course),
        outline: !!previous && !same,
        description: `${name}, ${["segunda", "terça", "quarta", "quinta", "sexta", "sábado"][day]}, ${clock(from)} a ${clock(to)}, turma ${section.id}`,
      };
    }),
  );
  const changes = previous
    ? card.picks
        .filter((s) => !unchanged(s))
        .map((s) => short.get(s.course) ?? s.course)
    : [];
  const end = weekEnd(pool.flatMap(({ picks }) => picks));
  const used = new Set(card.picks.flatMap((s) => s.meetings.map((m) => m.day)));
  const free = [0, 1, 2, 3, 4, 5].filter((d) => !used.has(d));

  function release(event: PointerEvent) {
    const from = start.current;
    start.current = null;
    setDrag(null);
    if (!from) return;
    const dx = event.clientX - from.x;
    const dy = event.clientY - from.y;
    if (Math.abs(dx) > FAR && Math.abs(dx) > Math.abs(dy)) {
      if (dx > 0) onKeep();
      else onPass();
    }
  }
  function key(event: KeyboardEvent) {
    if (event.key === "ArrowRight") {
      event.preventDefault();
      onKeep();
    } else if (event.key === "ArrowLeft") {
      event.preventDefault();
      onPass();
    }
  }

  return (
    <section className="space-y-3">
      {head}
      <div className="flex items-baseline justify-between gap-2">
        <StepTitle>Você guardaria esta semana?</StepTitle>
        <b className="shrink-0 text-sm text-ink-muted tabular-nums">
          {index + 1} de {pool.length}
        </b>
      </div>
      <p className="text-sm text-ink-muted" role="status">
        {previous ? (
          `Mudou · ${changes.join(", ") || "só a ordem"}`
        ) : (
          <>
            Deslize para guardar (→) ou passar (←)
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
      <div
        role="group"
        tabIndex={0}
        aria-label="Baralho de semanas"
        onKeyDown={key}
        onPointerDown={(e) => {
          start.current = { x: e.clientX, y: e.clientY };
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
        className="relative touch-pan-y select-none rounded-card before:absolute before:inset-x-3.5 before:-top-1.5 before:bottom-4 before:-z-10 before:rounded-card before:border before:border-line before:bg-tint after:absolute after:inset-x-7 after:-top-3 after:bottom-4 after:-z-20 after:rounded-card after:border after:border-line after:bg-surface-2 isolate"
      >
        <div
          className="rounded-card border border-line bg-surface p-2 shadow-[0_5px_18px_#18332510] [rotate:var(--tilt)] motion-reduce:[rotate:0deg] md:p-4"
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
            </span>
            <small className="text-ink-muted">{stats(card)}</small>
          </div>
          <WeekGrid
            label={`Semana da grade ${index + 1}`}
            events={events}
            end={end}
            free={free}
          />
        </div>
      </div>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-sm text-ink-muted">
          {plural(saved.length, "guardada", "guardadas")}
        </span>
        <button
          type="button"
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
      <div className="action-bar flex items-center gap-2">
        {undo}
        <span className="ml-auto" />
        <button type="button" onClick={onPass} className={quiet}>
          <Icon name="close" />
          Passar
        </button>
        <button type="button" onClick={onKeep} className={primary}>
          <Icon name="heart" />
          Guardar
        </button>
      </div>
    </section>
  );
}
