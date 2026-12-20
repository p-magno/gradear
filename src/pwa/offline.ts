const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

/**
 * "2026-12-19" as "19/12/2026". The date is only a day, with no hour: `new Date` would read it as
 * midnight in London, which is still the day before in Brazil.
 */
export function brazilianDay(date: string): string | null {
  const match = ISO_DATE.exec(date);
  return match && `${match[3]}/${match[2]}/${match[1]}`;
}

export function offlineNotice(collectedAt: string): string {
  const day = brazilianDay(collectedAt);
  return day
    ? `Sem internet: usando as turmas de ${day}`
    : "Sem internet: usando as últimas turmas salvas";
}
