import { useRef, useState } from "react";
import { Icon } from "./navigation";
import type { PlannedSchedule } from "../../planner/plan";
import type { ScorePart } from "../../scoring/score";

const BANDS = [
  { from: 75, mark: "▲", name: "Forte", style: "bg-good-soft text-good" },
  { from: 50, mark: "●", name: "Equilibrada", style: "bg-mid-soft text-mid" },
  { from: 0, mark: "▼", name: "Apertada", style: "bg-bad-soft text-bad" },
];

/** The score as a ring that fills up to 100, with the whole number inside. */
export function ScoreRing({
  score,
  size = 48,
  className = "",
}: {
  score: number;
  size?: number;
  className?: string;
}) {
  const shown = Math.round(score);
  return (
    <span
      className={`grid shrink-0 place-items-center rounded-full font-extrabold tracking-tight tabular-nums ${className}`}
      style={{
        width: size,
        height: size,
        fontSize: size * 0.378,
        background: `radial-gradient(closest-side, var(--surface) 79%, transparent 81%), conic-gradient(var(--accent) ${shown}%, var(--line) 0)`,
      }}
    >
      {shown}
    </span>
  );
}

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

/** The score in the header and, behind it, where each point came from. */
export function ScoreButton({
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
  const { score, parts } = schedule;
  return (
    <>
      <button
        type="button"
        aria-haspopup="dialog"
        aria-expanded={expanded}
        aria-label={`Nota ${Math.round(score)}. De onde vem a nota`}
        onClick={() => {
          setExpanded(true);
          dialog.current?.showModal();
        }}
        className="flex min-h-11 items-center gap-2.5 rounded-control px-2 text-sm font-semibold hover:bg-tint"
      >
        <ScoreRing score={score} size={38} />
        <span className="desktop-only">De onde vem a nota</span>
        <span className="mobile-only">Nota</span>
        <Icon name="down" className="size-4" />
      </button>
      <dialog
        aria-label="Nota da grade"
        ref={dialog}
        onClose={() => setExpanded(false)}
        className="score-dialog"
      >
        {expanded && (
          <div className="flex max-h-[calc(88dvh-44px)] flex-col gap-3">
            <div className="flex items-start justify-between gap-3">
              <div className="flex items-center gap-3">
                <ScoreRing score={score} size={48} />
                <div>
                  <h2 className="text-xl leading-tight font-bold">
                    De onde vem a nota {Math.round(score)}
                  </h2>
                  <p className="text-sm text-ink-muted">
                    {rank > 0 ? `Grade #${rank}` : "Sua escolha"} ·{" "}
                    {oneDecimal(score)} de 100. Somamos os pontos antes de
                    arredondar.
                  </p>
                </div>
              </div>
              <button
                type="button"
                aria-label="Fechar"
                className="grid size-11 shrink-0 place-items-center rounded-control hover:bg-tint"
                onClick={() => dialog.current?.close()}
              >
                <Icon name="close" />
              </button>
            </div>
            <div className="overflow-y-auto overscroll-contain">
              {parts.length ? (
                <ScoreBreakdown parts={parts} />
              ) : (
                <p className="py-3 text-sm text-ink-muted">
                  Nenhum critério com peso e dados disponíveis.
                </p>
              )}
              <p className="py-2 text-[13px] text-ink-muted">
                Critérios sem dados ficam fora da conta.
              </p>
            </div>
            <button
              type="button"
              onClick={() => {
                dialog.current?.close();
                onPriorities();
              }}
              className="min-h-11 w-full rounded-control bg-accent text-sm font-semibold text-on-accent hover:bg-accent-hover"
            >
              Ajustar prioridades
            </button>
          </div>
        )}
      </dialog>
    </>
  );
}
