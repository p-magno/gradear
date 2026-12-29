import type { Meeting, Period, Section } from "../engine/section";

const DAYS = ["seg", "ter", "qua", "qui", "sex", "sáb"];
export const DAY_NAMES = [
  "Segunda",
  "Terça",
  "Quarta",
  "Quinta",
  "Sexta",
  "Sábado",
];

export function listOf(items: readonly string[]): string {
  if (items.length < 2) return items.join("");
  return `${items.slice(0, -1).join(", ")} e ${items.at(-1)}`;
}

export function plural(n: number, one: string, many: string): string {
  return `${n.toLocaleString("pt-BR")} ${n === 1 ? one : many}`;
}

/** SIGAA shouts the names of people too. */
export function personName(name: string): string {
  return name
    .toLowerCase()
    .replace(
      /(^|[\s'-])(\p{L})/gu,
      (_, before, letter: string) => before + letter.toUpperCase(),
    )
    .replace(/ (D[aeo]s?|E) /g, (word) => word.toLowerCase());
}

export interface TimeSpan {
  readonly day: number;
  /** The first and the last block it takes. */
  readonly first: number;
  readonly last: number;
  readonly starts: string;
  readonly ends: string;
}

/** Joins the blocks that follow each other: a class from 14:00 to 15:50 is one span. */
export function spansOf(meetings: readonly Meeting[]): TimeSpan[] {
  const sorted = [...meetings].sort(
    (a, b) => a.day - b.day || a.block - b.block,
  );
  const spans: TimeSpan[] = [];
  for (const { day, block, starts, ends } of sorted) {
    const open = spans.at(-1);
    if (open && open.day === day && open.last + 1 === block) {
      spans[spans.length - 1] = { ...open, ends, last: block };
    } else {
      spans.push({ day, first: block, last: block, starts, ends });
    }
  }
  return spans;
}

/** "ter e qui 14:00–15:50" */
export function describeTimes({ meetings }: Pick<Section, "meetings">): string {
  const daysByHours = new Map<string, string[]>();
  for (const { day, starts, ends } of spansOf(meetings)) {
    const hours = `${starts}–${ends}`;
    daysByHours.set(hours, [...(daysByHours.get(hours) ?? []), DAYS[day]]);
  }
  return [...daysByHours]
    .map(([hours, days]) => `${listOf(days)} ${hours}`)
    .join(", ");
}

/** "seg, ter e qui" */
export function describeDays(picks: readonly Section[]): string {
  const days = new Set(picks.flatMap((s) => s.meetings.map((m) => m.day)));
  return listOf([...days].sort((a, b) => a - b).map((day) => DAYS[day]));
}

const CAMPUSES: Record<string, string> = {
  gama: "Gama",
  "darcy-ribeiro": "Darcy Ribeiro",
  ceilandia: "Ceilândia",
  planaltina: "Planaltina",
};

export function campusName(campus: string): string {
  return CAMPUSES[campus] ?? "campus não informado";
}

/** " em 05/03": the day the seats were read, since they change by the hour. */
export function describeSeatsDay(at?: string): string {
  return at ? ` em ${at.slice(8)}/${at.slice(5, 7)}` : "";
}

/** "15/03 a 11/05": the days a part-term Section runs, from ISO dates. */
export function describePeriod({ start, end }: Period): string {
  const day = (iso: string) => `${iso.slice(8)}/${iso.slice(5, 7)}`;
  return `${day(start)} a ${day(end)}`;
}

/** "Gama, sala S1" */
export function describePlace({ campus, room }: Section): string {
  return room ? `${campusName(campus)}, sala ${room}` : campusName(campus);
}

/** "no Darcy", "em Gama e Ceilândia": where an alternative is given, for a sentence. */
export function inCampusPhrase(campuses: readonly string[]): string {
  const known = campuses.filter((campus) => campus !== "unknown");
  if (known.length === 0) return "em campus não informado";
  if (known.length === 1 && known[0] === "darcy-ribeiro") return "no Darcy";
  return `em ${listOf(known.map(campusName))}`;
}
