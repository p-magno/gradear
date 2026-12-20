import { DAY_BLOCKS } from "../adapters/unb/meeting-time";
import type { Section } from "../engine/section";
import { listOf, spansOf } from "./format";

const SHORT_DAYS = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb"];
const FIRST_HOUR = 8;
const BAND_HOURS = 2;
/** The mini week has one band for every two hours from 8h to 18h. */
export const DAY_BANDS = 5;

function minutes(clock: string): number {
  const [hours, rest] = clock.split(":").map(Number);
  return hours * 60 + rest;
}

/** Minutes between one class and the next on the same day, over the whole week. */
export function waitMinutes(picks: readonly Section[]): number {
  const spans = spansOf(picks.flatMap((section) => section.meetings));
  let total = 0;
  for (let i = 1; i < spans.length; i += 1) {
    const [before, after] = [spans[i - 1], spans[i]];
    if (before.day !== after.day) continue;
    total += Math.max(0, minutes(after.starts) - minutes(before.ends));
  }
  return total;
}

/** "4h20 de espera", "45 min de espera" or "sem espera". */
export function describeWait(total: number): string {
  if (total <= 0) return "sem espera";
  const [hours, rest] = [Math.floor(total / 60), total % 60];
  if (hours === 0) return `${rest} min de espera`;
  return `${hours}h${rest === 0 ? "" : String(rest).padStart(2, "0")} de espera`;
}

/** "Seg e Sáb livres", "Sáb livre" or "sem dia livre". */
export function describeFreeDays(picks: readonly Section[]): string {
  const busy = new Set(picks.flatMap((s) => s.meetings.map((m) => m.day)));
  const free = SHORT_DAYS.filter((_, day) => !busy.has(day));
  if (free.length === 0) return "sem dia livre";
  return `${listOf(free)} ${free.length === 1 ? "livre" : "livres"}`;
}

export interface MiniWeek {
  /** Bands from 8h on, each with six days; the course taking the band, or null. */
  readonly bands: readonly (readonly (string | null)[])[];
}

/** Six days by five bands of two hours, plus a band for the night when there is a class in it. */
export function miniWeek(picks: readonly Section[]): MiniWeek {
  const night = DAY_BLOCKS.findIndex(({ starts }) => starts >= "18:00");
  const bandOf = (clock: string) =>
    Math.min(
      Math.floor((minutes(clock) - FIRST_HOUR * 60) / (BAND_HOURS * 60)),
      DAY_BANDS,
    );
  const hasNight = picks.some((s) =>
    s.meetings.some(({ block }) => block >= night),
  );
  const bands = Array.from({ length: DAY_BANDS + (hasNight ? 1 : 0) }, () =>
    Array.from<string | null>({ length: 6 }).fill(null),
  );
  for (const section of picks) {
    for (const { day, block } of section.meetings) {
      const band = bandOf(DAY_BLOCKS[block].starts);
      if (band < bands.length) bands[band][day] = section.course;
    }
  }
  return { bands };
}
