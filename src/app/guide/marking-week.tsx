import type { ReactNode } from "react";
import { DAY_BLOCKS } from "../../adapters/unb/meeting-time";
import { type WeekMask, blocksIn, weekOf } from "../../engine/week-mask";
import { DAY_NAMES, plural } from "../../text/format";
import { FREE_TONES, HourGrid } from "../planner/hour-grid";
import { MARK_NAMES, type Mark, type OnMark, isOn } from "../planner/marks";
import { thenToTitle } from "../planner/then-to-title";
import { Kicker, StepTitle, primary, quiet } from "./ui";

/** What is left with the hours marked so far; `found` is null while the search runs again. */
export interface Count {
  readonly found: number | null;
  /** False when the search ran out of time: there are at least `found`. */
  readonly complete: boolean;
}

function countInWords({ found, complete }: Count): string {
  if (found === null) return "contando…";
  if (found === 0)
    return complete ? "nenhuma grade" : "nenhuma apareceu a tempo";
  return `${complete ? "" : "pelo menos "}${plural(found, "grade", "grades")}`;
}

/**
 * An empty week, every hour of UnB on it, where a touch marks or unmarks "Não posso" (ADR 0069).
 * The start of the path and the deck open it; the calendar has both marks and the bar.
 */
export function MarkingWeek({
  avoid,
  blocked,
  count,
  help,
  onMark,
  onDone,
}: {
  avoid: WeekMask;
  blocked: WeekMask;
  /** A failed search has no count. The alert takes its place. */
  count: Count | null;
  /** What to do when no Schedule is left. */
  help: ReactNode;
  onMark: OnMark;
  onDone: () => void;
}) {
  const left = count && countInWords(count);
  return (
    <section className="space-y-3">
      <Kicker>Seus compromissos</Kicker>
      <StepTitle>Quando você não pode?</StepTitle>
      <p className="max-w-prose text-sm text-ink-muted">
        Toque nos horários de trabalho, estágio ou outro compromisso. As turmas
        com aula ali saem da busca. Fica só neste aparelho.
      </p>
      <HourGrid blocks={DAY_BLOCKS} className="md:[--row:2.25rem]">
        {DAY_BLOCKS.flatMap(({ starts }, block) =>
          DAY_NAMES.map((name, day) => {
            let mark: Mark | null = null;
            if (isOn(blocked, day, block)) mark = "blocked";
            else if (isOn(avoid, day, block)) mark = "avoid";
            const word = mark && MARK_NAMES[mark];
            return (
              <button
                key={`${day}-${block}`}
                type="button"
                aria-label={`${name} ${starts}${word ? `, ${word}` : ""}`}
                onClick={() =>
                  onMark(
                    weekOf([{ day, block }]),
                    mark === "blocked" ? null : "blocked",
                  )
                }
                style={{ gridColumn: day + 2, gridRow: block + 2 }}
                className={`min-w-0 rounded-[7px] text-[10px] leading-[1.05] focus-visible:z-10 focus-visible:-outline-offset-2 @min-[34rem]:text-xs ${mark ? FREE_TONES[mark] : "bg-surface-2 hover:bg-tint"}`}
              >
                {word}
              </button>
            );
          }),
        )}
      </HourGrid>
      {help}
      <p role="status" className="sr-only">
        {left}
      </p>
      <div className="action-bar sticky bottom-0 z-5 flex flex-wrap items-center justify-end gap-2 border-t border-line bg-surface py-3 md:-bottom-9">
        {blocksIn(blocked) > 0 && (
          <button
            type="button"
            onClick={() => thenToTitle(() => onMark(blocked, null))}
            className={quiet}
          >
            Limpar
          </button>
        )}
        <button type="button" onClick={onDone} className={primary}>
          Pronto{left && ` · ${left}`}
        </button>
      </div>
    </section>
  );
}
