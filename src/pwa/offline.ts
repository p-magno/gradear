const ISO_DATE = /^(\d{4})-(\d{2})-(\d{2})$/;

export function offlineNotice(collectedAt: string): string {
  const match = ISO_DATE.exec(collectedAt);
  if (!match) return "Sem internet: usando as últimas turmas salvas";
  const [, year, month, day] = match;
  return `Sem internet: usando as turmas de ${day}/${month}/${year}`;
}
