import type { Section } from "../../engine/section";
import { describeDays } from "../../text/format";
import { miniWeek } from "../../text/week-summary";

const LETTERS = ["S", "T", "Q", "Q", "S", "S"];

/** The week in thirty small squares: busy ones take the colour of their course. */
export function MiniWeek({
  picks,
  colors,
  className = "w-[104px]",
}: {
  picks: readonly Section[];
  colors: ReadonlyMap<string, number>;
  className?: string;
}) {
  const { bands } = miniWeek(picks);
  return (
    <span
      role="img"
      aria-label={`Aulas ${describeDays(picks)}`}
      className={`grid shrink-0 grid-cols-6 gap-0.5 text-center text-[10px] text-ink-muted ${className}`}
    >
      {LETTERS.map((letter, day) => (
        <span key={day} aria-hidden>
          {letter}
        </span>
      ))}
      {bands.flatMap((band, row) =>
        band.map((course, day) => (
          <i
            key={`${row}-${day}`}
            aria-hidden
            className="h-1.5 rounded-[2px] bg-tint"
            style={
              course
                ? { background: `var(--cat-${colors.get(course) ?? 7})` }
                : undefined
            }
          />
        )),
      )}
    </span>
  );
}
