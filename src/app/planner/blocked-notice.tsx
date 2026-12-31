import { meetingsOf } from "../../adapters/unb/meeting-time";
import type { Section } from "../../engine/section";
import { type WeekMask, blocksIn } from "../../engine/week-mask";
import { conflictOf } from "../../planner/blocked";
import { describeTimes } from "../../text/format";

/** "seg e qua 08:00–09:50" */
export const weekInWords = (week: WeekMask) =>
  describeTimes({ meetings: meetingsOf(week) });

/** One line for a week that stays, kept or named by a link, with a class in a marked hour. */
export function BlockedNotice({
  picks,
  blocked,
}: {
  picks: readonly Section[];
  blocked: WeekMask;
}) {
  const conflict = conflictOf(picks, blocked);
  if (blocksIn(conflict) === 0) return null;
  return (
    <p className="rounded-control bg-bad-soft px-2 py-1 text-bad">
      Tem aula em {weekInWords(conflict)}, e você marcou que não pode.
    </p>
  );
}
