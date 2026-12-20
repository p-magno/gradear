import { factsOf } from "../criteria/facts";
import { type TravelMinutes, compatible } from "../engine/constraints";
import type { Section } from "../engine/section";
import { scoreOf } from "../scoring/score";
import type { PlanRequest } from "./plan";

/** What to take if one Section of the chosen Schedule fills up. */
export interface Backup {
  readonly section: Section;
  /** Null when no other Section of that Course fits with the rest. */
  readonly backup: Section | null;
  readonly score: number | null;
}

/** Changes one Section at a time and keeps the others, so it needs no new search. */
export function backupsFor(
  picks: readonly Section[],
  { candidates, context, weights }: PlanRequest,
  travelMinutes: TravelMinutes,
): Backup[] {
  return picks.map((section) => {
    const rest = picks.filter((other) => other !== section);
    const options = candidates
      .flatMap(({ sections }) => (sections.includes(section) ? sections : []))
      .filter(
        (other) =>
          other.id !== section.id &&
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
