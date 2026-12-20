import { useEffect, useRef, useState } from "react";
import type { PlannedSchedule } from "../../planner/plan";
import { plural } from "../../text/format";
import type { ScorePart } from "../../scoring/score";

const BANDS = [
  { from: 75, mark: "▲", name: "Forte", style: "bg-good-soft text-good" },
  { from: 50, mark: "●", name: "Equilibrada", style: "bg-mid-soft text-mid" },
  { from: 0, mark: "▼", name: "Apertada", style: "bg-bad-soft text-bad" },
];

export function ScoreBadge({ score }: { score: number }) {
  const shown = Math.round(score);
  const { mark, name, style } =
    BANDS.find(({ from }) => shown >= from) ?? BANDS[BANDS.length - 1];
  return (
    <span className="flex items-center gap-2">
      <span className="text-[28px] lg:text-[32px] leading-none font-extrabold tabular-nums">
        {shown}
      </span>
      <span className={`rounded-full px-2 py-0.5 text-xs font-medium ${style}`}>
        <span aria-hidden>{mark}</span> {name}
      </span>
    </span>
  );
}

/** One decimal, so that the parts still add up to the score. */
function oneDecimal(points: number): string {
  return points.toLocaleString("pt-BR", { maximumFractionDigits: 1 });
}

/** One bar per Criterion: how long it could be, and how much of it was won. */
export function ScoreBreakdown({ parts }: { parts: readonly ScorePart[] }) {
  const longest = Math.max(...parts.map(({ max }) => max));
  return (
    <ul className="divide-y divide-line">
      {parts.map(({ id, label, points, max, explanation }) => (
        <li key={id} className="py-3 text-sm">
          <div className="flex flex-wrap items-baseline justify-between gap-x-2">
            <span className="font-medium">{label}</span>
            <span className="text-xs font-medium tabular-nums">
              {oneDecimal(points)} de {oneDecimal(max)} pontos
            </span>
          </div>
          <div
            aria-hidden
            className="my-1.5 h-1.5 rounded-full bg-surface-2"
            style={{ width: `${(100 * max) / longest}%` }}
          >
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${(100 * points) / max}%` }}
            />
          </div>
          <p className="text-[13px] text-ink-muted">{explanation}</p>
        </li>
      ))}
    </ul>
  );
}

export function ScorePanel({
  schedule,
  rank,
  onPriorities,
}: {
  schedule: PlannedSchedule;
  rank: number;
  onPriorities: () => void;
}) {
  const [expanded, setExpanded] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (!expanded) return;
    const wide = window.matchMedia("(min-width: 64rem)");
    const close = () => dialog.current?.close();
    wide.addEventListener("change", close);
    return () => wide.removeEventListener("change", close);
  }, [expanded]);
  const { score, parts, picks } = schedule;
  const summary = (
    <span className="flex items-center gap-2 lg:gap-3">
      <ScoreBadge score={score} />
      <span className="text-left text-xs text-ink-muted">
        <span className="block text-sm font-semibold text-ink">
          {rank > 0 ? `Grade #${rank}` : "Sua escolha"}
        </span>
        {plural(picks.length, "disciplina", "disciplinas")}
      </span>
    </span>
  );
  const details = (
    <>
      <h3 className="font-semibold">De onde vem a nota {Math.round(score)}</h3>
      {parts.length ? (
        <ScoreBreakdown parts={parts} />
      ) : (
        <p className="py-3 text-sm text-ink-muted">
          Nenhum critério com peso e dados disponíveis.
        </p>
      )}
    </>
  );
  const priorities = (
    <button
      type="button"
      onClick={() => {
        if (dialog.current?.open) dialog.current.close();
        onPriorities();
      }}
      className="min-h-11 w-full rounded-control border border-line-strong bg-surface text-sm font-semibold hover:bg-surface-2"
    >
      Ajustar prioridades
    </button>
  );
  return (
    <>
      <aside
        aria-label="Nota da grade"
        className="sticky top-6 hidden max-h-[calc(100dvh-3rem)] flex-col rounded-card border border-line bg-surface lg:flex"
      >
        <div className="border-b border-line p-4" aria-live="polite">
          <p className="mb-3 text-xs font-semibold tracking-wider text-ink-muted uppercase">
            Nota da grade · até 100
          </p>
          {summary}
        </div>
        <div className="overflow-y-auto px-4 pt-4">{details}</div>
        <div className="border-t border-line p-3">{priorities}</div>
      </aside>
      <div className="score-dock lg:hidden">
        <button
          type="button"
          aria-haspopup="dialog"
          aria-expanded={expanded}
          aria-controls="score-sheet"
          onClick={() => {
            setExpanded(true);
            dialog.current?.showModal();
          }}
          className="flex w-full items-center justify-between gap-1 px-4 py-3 focus-visible:-outline-offset-4"
        >
          <span aria-live="polite">
            <span className="sr-only">Nota de 0 a 100 </span>
            {summary}
          </span>
          <span className="shrink-0 text-sm font-semibold text-accent-hover">
            Ver nota <span aria-hidden>⌃</span>
          </span>
        </button>
        <dialog
          id="score-sheet"
          onClose={() => setExpanded(false)}
          aria-label="Nota da grade"
          ref={dialog}
          className="score-sheet text-ink backdrop:bg-black/35"
        >
          <div className="flex items-center justify-between border-b border-line px-4 py-2">
            {summary}
            <button
              type="button"
              className="min-h-11 text-sm font-semibold text-accent-hover"
              onClick={() => dialog.current?.close()}
            >
              Fechar
            </button>
          </div>
          <div className="overflow-y-auto overscroll-contain px-4 pt-4">
            {expanded && details}
          </div>
          <div className="border-t border-line p-3">{priorities}</div>
        </dialog>
      </div>
    </>
  );
}
