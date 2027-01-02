import type { WeekMask } from "../../engine/week-mask";
import { ReleaseButtons } from "../planner/release-buttons";

/**
 * There are schedules, but none with what the student answered on the path fits the hours left by
 * "Não posso" (ADR 0069): says it, and which hours to free without changing the answers.
 */
export function NoneLeft({
  answered,
  complete,
  weeks,
}: {
  answered: "respostas" | "escolhas";
  /** False when the search ran out of time: one may exist. */
  complete: boolean;
  /** The hours to free, one option each; empty while they are searched. */
  weeks: readonly WeekMask[];
}) {
  return (
    <div className="space-y-2 rounded-card border border-bad bg-bad-soft p-3 text-sm">
      <p>
        Nenhuma grade com as suas {answered}{" "}
        {complete ? "cabe" : "apareceu a tempo"} nos horários em que você pode.
      </p>
      {weeks.length > 0 && (
        <>
          <p className="font-medium">
            Para aparecer grade, libere
            {weeks.length > 1 ? " um destes horários" : ""}:
          </p>
          <ReleaseButtons options={weeks.map((week) => ({ week }))} />
        </>
      )}
    </div>
  );
}
