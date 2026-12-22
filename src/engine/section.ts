import type { WeekBlock, WeekMask } from "./week-mask";

export interface Meeting extends WeekBlock {
  /** "HH:MM", always two digits, so the text sorts like the clock. */
  readonly starts: string;
  readonly ends: string;
}

/** ISO dates sort like the calendar, so they are compared as text. */
export interface Period {
  readonly start: string;
  readonly end: string;
}

const DAY_MS = 86_400_000;

/** Days since 1970 of an ISO date, read as UTC so no time zone or daylight saving can move it. */
function dayNumber(iso: string): number {
  return (
    Date.UTC(+iso.slice(0, 4), +iso.slice(5, 7) - 1, +iso.slice(8)) / DAY_MS
  );
}

/**
 * Whether two periods share at least one date that falls on one of the weekdays (bit 0 is
 * Monday); a missing period is the whole term. Seven days or more always hold every weekday.
 */
export function meetOnWeekdays(
  a: Period | undefined,
  b: Period | undefined,
  weekdays: number,
): boolean {
  const start =
    a && b ? (a.start > b.start ? a.start : b.start) : (a ?? b)?.start;
  const end = a && b ? (a.end < b.end ? a.end : b.end) : (a ?? b)?.end;
  if (start === undefined || end === undefined) return true;
  const first = dayNumber(start);
  const last = dayNumber(end);
  if (last - first >= 6) return true;
  for (let day = first; day <= last; day++) {
    /** 1970-01-01 was a Thursday, the fourth day of a week that starts on Monday. */
    if ((weekdays >> ((day + 3) % 7)) & 1) return true;
  }
  return false;
}

/** One offering of a Course. */
export interface Section {
  /** The code of the Course it offers. */
  readonly course: string;
  readonly id: string;
  readonly campus: string;
  readonly meetings: readonly Meeting[];
  readonly week: WeekMask;
  readonly professors: readonly string[];
  /** Null when the university does not publish it. */
  readonly room: string | null;
  /** Null when the university does not publish them, or when they are too old to help. */
  readonly seats: {
    readonly offered: number;
    readonly taken: number;
    /** ISO date when they were read. */
    readonly at?: string;
  } | null;
  /**
   * Days (ISO "YYYY-MM-DD", both ends included) when it runs, when only part of the term.
   * Absent: the whole term, so it meets every other Section.
   */
  readonly period?: Period;
  /** How many Sections at the same times it stands for in a search; one when absent. */
  readonly ways?: number;
}

/** Without known seats nothing is full. */
export function isFull({ seats }: Pick<Section, "seats">): boolean {
  return seats !== null && seats.taken >= seats.offered;
}

/** How many real Schedules these Sections stand for. */
export function waysOf(picks: readonly Section[]): number {
  return picks.reduce((product, { ways = 1 }) => product * ways, 1);
}
