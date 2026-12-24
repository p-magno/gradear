/** First and last day of classes, from UnB's academic calendar (CEPE resolution 0151/2026). */
const TERMS: Record<string, { first: string; last: string }> = {
  "2027.1": { first: "2027-03-15", last: "2027-07-16" },
};

export function termDates(term: string) {
  return TERMS[term] ?? null;
}

/** The last minute of classes, in Brasília; null for a term without registered dates. */
export function termEnd(term: string): Date | null {
  const dates = termDates(term);
  return dates && new Date(`${dates.last}T23:59:59-03:00`);
}
