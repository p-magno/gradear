import type { Context } from "../criteria/criteria";
import { factsOf } from "../criteria/facts";
import type { Candidate } from "../engine/generate";
import type { Section } from "../engine/section";
import { scoreOf } from "../scoring/score";
import type { Weights } from "../scoring/weights";

/** Sections of a Course with the same key fill the week the same way. */
function weekKey({ campus, week }: Section): string {
  return `${campus}|${week.join(".")}`;
}

/** The other Sections of the Course at the same times on the same Campus. */
export function twinsOf(
  section: Section,
  sections: readonly Section[],
): Section[] {
  return sections.filter(
    (other) =>
      other.course === section.course &&
      other.id !== section.id &&
      weekKey(other) === weekKey(section),
  );
}

/**
 * Leaves one Section for each time and Campus, the one that scores the most by itself: at the
 * same times, only what belongs to the Section (seats, Professors) can tell them apart. It
 * says how many it stands for, so that the counts stay true. The best ones come first, which
 * matters when the search has to stop halfway.
 */
export function groupSameTimes(
  candidates: readonly Candidate[],
  { context, weights }: { context: Context; weights: Weights },
): Candidate[] {
  return candidates.map((candidate) => {
    const groups = new Map<
      string,
      { best: Section; score: number; ways: number }
    >();
    for (const section of candidate.sections) {
      const key = weekKey(section);
      const score = scoreOf(factsOf([section]), context, weights);
      const group = groups.get(key);
      if (!group) groups.set(key, { best: section, score, ways: 1 });
      else {
        group.ways += 1;
        if (score > group.score) Object.assign(group, { best: section, score });
      }
    }
    return {
      ...candidate,
      sections: [...groups.values()]
        .sort((a, b) => b.score - a.score)
        .map(({ best, ways }) => ({ ...best, ways })),
    };
  });
}
