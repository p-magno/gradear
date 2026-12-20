import type { Section } from "../engine/section";

/** What SIGAA asks for: the code of the Course and the Section. */
export function sigaaLine({ course, id }: Section): string {
  return `${course} · Turma ${id}`;
}

export function sigaaText(picks: readonly Section[]): string {
  return picks.map(sigaaLine).join("\n");
}
