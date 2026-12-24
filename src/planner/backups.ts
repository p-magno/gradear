import { factsOf } from "../criteria/facts";
import { type TravelMinutes, compatible } from "../engine/constraints";
import { type Section, isFull } from "../engine/section";
import { scoreOf } from "../scoring/score";
import { sectionKey } from "../guide/next-question";
import type { PlanRequest } from "./plan";

/** What to take if one Section of the chosen Schedule fills up. */
export interface Backup {
  readonly section: Section;
  /** Null when no other Section of that Course has a seat and fits with the rest. */
  readonly backup: Section | null;
  readonly score: number | null;
}

/**
 * Changes one Section at a time and keeps the others, so it needs no new search. Sections are
 * told apart by Course and id: the ones that come back from the worker are copies. A Section with
 * a Professor the student avoids is only offered when there is no other.
 */
export function backupsFor(
  picks: readonly Section[],
  { candidates, context, weights, avoided }: PlanRequest,
  travelMinutes: TravelMinutes,
): Backup[] {
  const last = new Set(avoided);
  return picks.map((section) => {
    const rest = picks.filter(({ course }) => course !== section.course);
    const options = candidates
      .flatMap(({ sections }) => sections)
      .filter(
        (other) =>
          other.course === section.course &&
          other.id !== section.id &&
          !isFull(other) &&
          rest.every((p) => compatible(p, other, travelMinutes)),
      )
      .map((backup) => ({
        section,
        backup,
        score: scoreOf(factsOf([...rest, backup]), context, weights),
      }))
      .sort(
        (a, b) =>
          Number(last.has(sectionKey(a.backup))) -
            Number(last.has(sectionKey(b.backup))) || b.score - a.score,
      );
    return options[0] ?? { section, backup: null, score: null };
  });
}
