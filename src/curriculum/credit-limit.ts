/** A partial credit cannot raise the limit for the term (ADR 0067). */
export function wholeCredits(hours: number | null | undefined): number | null {
  return hours != null && hours >= 15 ? Math.floor(hours / 15) : null;
}

export function creditLimit(
  hours: number | null | undefined,
  published: number,
): number {
  return wholeCredits(hours) ?? published;
}
