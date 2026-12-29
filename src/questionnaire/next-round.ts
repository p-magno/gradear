const HOUR = 60 * 60 * 1000;

/**
 * The day an answer sent now may show up, as "03/01". The answers are read once a week, on Sunday
 * morning in Brasília, so one sent on a Sunday may be late for that round and waits for the next.
 */
export function nextRound(now: Date): string {
  // Brasília has been three hours behind UTC all year since 2019.
  const day = new Date(now.getTime() - 3 * HOUR);
  day.setUTCDate(day.getUTCDate() + 7 - day.getUTCDay());
  return `${two(day.getUTCDate())}/${two(day.getUTCMonth() + 1)}`;
}

const two = (value: number) => String(value).padStart(2, "0");
