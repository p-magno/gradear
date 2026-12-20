import {
  type TravelMinutes,
  compatible,
  withinCredits,
} from "../engine/constraints";
import { type PlanRequest, type PlannedSchedule, scheduleOf } from "./plan";

/**
 * The Schedule that an address or the guided path names ("course-id+course-id"), even when it
 * is not among the ones the search kept. Null when it breaks any rule of the search.
 */
export function chosenSchedule(
  key: string,
  request: PlanRequest,
  travelMinutes: TravelMinutes,
): PlannedSchedule | null {
  const { candidates, credits, required } = request;
  const picked = key.split("+").map((name) => {
    for (const candidate of candidates) {
      const section = candidate.sections.find(
        ({ course, id }) => `${course}-${id}` === name,
      );
      if (section) return { section, candidate };
    }
    return null;
  });
  const found = picked.filter((pick) => pick !== null);
  if (found.length < picked.length) return null;

  const fulfilled = found.flatMap(
    ({ candidate: { code, fulfils } }) => fulfils ?? [code],
  );
  const picks = found.map(({ section }) => section);
  const total = found.reduce((sum, pick) => sum + pick.candidate.credits, 0);
  const possible =
    new Set(fulfilled).size === fulfilled.length &&
    required.every((code) => fulfilled.includes(code)) &&
    withinCredits(total, credits) &&
    picks.every((a, i) =>
      picks.slice(i + 1).every((b) => compatible(a, b, travelMinutes)),
    );
  return possible ? scheduleOf(picks, request) : null;
}
