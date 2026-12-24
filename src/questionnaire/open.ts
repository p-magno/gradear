import { currentTerm } from "./eligible";

/** Back to the same term two years ago, as the invitation does (ADR 0035). */
const TERMS_BACK = 4;

/** The terms somebody may tell about on the open page, newest first. */
export function openTerms(
  today: Date,
  termEnd: (term: string) => Date | null,
): string[] {
  const current = currentTerm(today);
  const [year, half] = current.split(".").map(Number);
  const past = Array.from({ length: TERMS_BACK }, (_, i) => {
    const halves = year * 2 + half - 2 - i;
    return `${Math.floor(halves / 2)}.${(halves % 2) + 1}`;
  });
  const end = termEnd(current);
  return end !== null && end <= today ? [current, ...past] : past;
}
