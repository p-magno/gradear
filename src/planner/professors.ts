import type { Candidate } from "../engine/generate";
import type { Section } from "../engine/section";
import { sectionKey } from "../guide/next-question";

export type Stance = "want" | "avoid";

/** By Course, then by Professor. Who is not here is "tanto faz". */
export type ProfessorChoices = Readonly<
  Record<string, Readonly<Record<string, Stance>>>
>;

/** The choices with one more, or one less: null is "tanto faz". */
export function marked(
  choices: ProfessorChoices,
  course: string,
  professor: string,
  stance: Stance | null,
): ProfessorChoices {
  const others = Object.entries(choices[course] ?? {}).filter(
    ([name]) => name !== professor,
  );
  const stances = stance ? [...others, [professor, stance] as const] : others;
  const courses = Object.entries(choices).filter(([code]) => code !== course);
  return Object.fromEntries(
    stances.length > 0
      ? [...courses, [course, Object.fromEntries(stances)]]
      : courses,
  );
}

/** The choices left when these courses go. */
export function withoutCourses(
  choices: ProfessorChoices,
  gone: readonly string[],
): ProfessorChoices {
  return Object.fromEntries(
    Object.entries(choices).filter(([course]) => !gone.includes(course)),
  );
}

/**
 * The Sections the student asked to see first and last (ADR 0053). It only orders the Schedules:
 * none leaves the search (ADR 0002). One Professor avoided is enough, whoever else teaches it.
 */
export function sectionsByChoice(
  candidates: readonly Candidate[],
  choices: ProfessorChoices,
): { preferred: string[]; avoided: string[] } {
  const preferred: string[] = [];
  const avoided: string[] = [];
  for (const section of candidates.flatMap((c) => c.sections)) {
    const stances = section.professors.map(
      (professor) => choices[section.course]?.[professor],
    );
    if (stances.includes("avoid")) avoided.push(sectionKey(section));
    else if (stances.includes("want")) preferred.push(sectionKey(section));
  }
  return { preferred, avoided };
}

/** The Professors the student avoided who are in these Sections, for the notice of a week. */
export function avoidedIn(
  picks: readonly Section[],
  choices: ProfessorChoices,
): string[] {
  return [
    ...new Set(
      picks.flatMap(({ course, professors }) =>
        professors.filter((name) => choices[course]?.[name] === "avoid"),
      ),
    ),
  ];
}
