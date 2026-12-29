/**
 * First and last day of classes, from UnB's academic calendars: 2026.2 from the calendar of
 * activities of the SAA of 25/06/2026, and 2027.1 from CEPE resolution 0151/2026.
 */
const TERMS: Record<string, { first: string; last: string }> = {
  "2026.2": { first: "2026-08-10", last: "2026-12-14" },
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
