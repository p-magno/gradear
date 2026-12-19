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
      <span className="text-3xl leading-none font-extrabold tabular-nums">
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
        <li key={id} className="py-2">
          <div className="flex items-baseline justify-between gap-3">
            <span className="font-medium">{label}</span>
            <span className="text-sm tabular-nums">
              {oneDecimal(points)} de {oneDecimal(max)} pontos
            </span>
          </div>
          <div
            aria-hidden
            className="my-1 h-2 rounded-full bg-surface-2"
            style={{ width: `${(100 * max) / longest}%` }}
          >
            <div
              className="h-full rounded-full bg-accent"
              style={{ width: `${(100 * points) / max}%` }}
            />
          </div>
          <p className="text-sm text-ink-muted">{explanation}</p>
        </li>
      ))}
    </ul>
  );
}
