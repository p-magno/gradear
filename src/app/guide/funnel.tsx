import { useEffect, useState } from "react";
import { funnelPoints } from "../../guide/funnel";

const LABELS = ["Todas", "Essencial", "Sem o ruim", "Restam", "A sua"];
const MS = 220;

/** The numbers glide to their new values, unless the student asked for less motion. */
function useGlide(target: readonly (number | null)[]): (number | null)[] {
  const [shown, setShown] = useState<(number | null)[]>([...target]);
  const key = target.join(",");
  useEffect(() => {
    if (window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) {
      setShown([...target]);
      return;
    }
    const from = shown;
    const start = performance.now();
    let frame = requestAnimationFrame(function step(now) {
      const p = Math.min(1, (now - start) / MS);
      setShown(
        target.map((n, i) => {
          const before = from[i];
          if (n === null || before === null || before === undefined) return n;
          return n + (before - n) * (1 - p) ** 3;
        }),
      );
      if (p < 1) frame = requestAnimationFrame(step);
    });
    return () => cancelAnimationFrame(frame);
    // `shown` is where the glide starts, not something to restart it.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [key]);
  return shown;
}

/**
 * How many Schedules are left after each answer, with exact numbers and a height that
 * follows the logarithm (ADR 0032). `counts[i]` is null for the stages not reached.
 */
export function Funnel({
  counts,
  stage,
  total,
  deck,
  complete,
}: {
  counts: readonly (number | null)[];
  stage: number;
  total: number;
  deck: boolean;
  complete: boolean;
}) {
  const glide = useGlide(counts);
  const { solid, ghost } = funnelPoints(glide, stage, Math.max(total, 1));
  const labels = LABELS.map((label, i) => {
    if (i !== 3) return label;
    return deck ? "Na pilha" : counts[3] === 1 ? "Resta" : "Restam";
  });
  return (
    <div aria-live="polite" className="border-b border-line pb-3">
      <svg
        viewBox="0 0 100 40"
        preserveAspectRatio="none"
        aria-hidden
        className="h-3.5 w-full md:h-5"
      >
        <line
          x1="0"
          x2="100"
          y1="20"
          y2="20"
          className="fill-none stroke-line [stroke-dasharray:4_3] [stroke-width:1.5] [vector-effect:non-scaling-stroke]"
        />
        {ghost && (
          <polygon
            points={ghost}
            className="fill-none stroke-line [stroke-dasharray:4_3] [stroke-width:1.5] [vector-effect:non-scaling-stroke]"
          />
        )}
        <polygon points={solid} className="fill-accent" />
      </svg>
      <ol className="mt-1.5 grid grid-cols-5 text-[11px] text-ink-muted md:text-[13px]">
        {labels.map((label, i) => (
          <li
            key={label}
            aria-current={i === stage ? "step" : undefined}
            className={`flex flex-col items-center justify-center gap-px md:flex-row md:gap-1.5 ${
              i === stage ? "font-bold text-accent" : ""
            }`}
          >
            <b
              className={`text-sm tabular-nums md:text-[15px] ${
                i === stage ? "rounded-md bg-accent-soft px-1.5" : ""
              }`}
            >
              {i <= stage && counts[i] !== null && (complete || counts[i] !== 0)
                ? `${i === 0 && !complete ? "+" : ""}${counts[i]?.toLocaleString("pt-BR")}`
                : i === 4
                  ? "1"
                  : "–"}
            </b>
            {label}
          </li>
        ))}
      </ol>
    </div>
  );
}
