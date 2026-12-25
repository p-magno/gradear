/**
 * The instants that change what a free seat means, from UnB's academic calendar, in Brasília time
 * (ADR 0051). The calendar gives the last day of each stage, so a stage ends at the midnight after it.
 */
const ENROLLMENT: Readonly<
  Record<
    string,
    {
      readonly secondRoundEnds: string;
      readonly extraordinaryOpens: string;
      readonly extraordinaryEnds: string;
    }
  >
> = {
  "2027.1": {
    secondRoundEnds: "2027-03-09T00:00:00-03:00",
    extraordinaryOpens: "2027-03-10T14:00:00-03:00",
    extraordinaryEnds: "2027-03-16T00:00:00-03:00",
  },
};

/** `reserved`: some free seats may be only for other degrees. `first-come`: no reservation applies. */
export type SeatRule = "reserved" | "first-come";

/** Which rule the free seats follow at that instant, or null when no stage is known to apply. */
export function seatRule(term: string, now: Date): SeatRule | null {
  const dates = ENROLLMENT[term];
  if (!dates) return null;
  const before = (instant: string) => now < new Date(instant);
  if (before(dates.secondRoundEnds)) return "reserved";
  if (before(dates.extraordinaryOpens)) return null;
  return before(dates.extraordinaryEnds) ? "first-come" : null;
}
