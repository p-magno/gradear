import { useState } from "react";
import type { PlannedSchedule } from "../../planner/plan";
import type { Choices, Panel } from "./choices";
import { scheduleKey } from "./schedule-list";

/**
 * A link can open a week before its curriculum arrives without naming a schedule.
 * Remember the first week actually shown, off the address. The automatic campus
 * choice keeps the wanted array, but a new list or another link replaces it.
 */
export function useOpenedWeek(
  { selected, wanted }: Choices,
  panel: Panel,
  pending: PlannedSchedule | undefined,
) {
  const [shown, setShown] = useState<{
    wanted: Choices["wanted"];
    key: string;
  } | null>(null);
  const showing = !selected && (panel === "week" || panel === "ready");
  if (shown && (!showing || shown.wanted !== wanted)) setShown(null);
  if (!shown && showing && pending)
    setShown({ wanted, key: scheduleKey(pending) });
  return selected ?? (showing && shown?.wanted === wanted ? shown.key : null);
}
