import { factsOf } from "../criteria/facts";
import { type TravelMinutes, compatible } from "../engine/constraints";
import { type Section, isFull } from "../engine/section";
import { scoreOf } from "../scoring/score";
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
 * told apart by Course and id: the ones that come back from the worker are copies.
 */
export function backupsFor(
  picks: readonly Section[],
  { candidates, context, weights }: PlanRequest,
  travelMinutes: TravelMinutes,
): Backup[] {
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
      .sort((a, b) => b.score - a.score);
    return options[0] ?? { section, backup: null, score: null };
  });
}
