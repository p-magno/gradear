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

/** Whether two periods share a day; a missing one is the whole term. */
export function overlaps(a?: Period, b?: Period): boolean {
  return !a || !b || (a.start <= b.end && b.start <= a.end);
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
  /** Null when the university does not publish them. */
  readonly seats: { readonly offered: number; readonly taken: number } | null;
  /**
   * Days (ISO "YYYY-MM-DD", both ends included) when it runs, when only part of the term.
   * Absent: the whole term, so it meets every other Section.
   */
  readonly period?: Period;
  /** How many Sections at the same times it stands for in a search; one when absent. */
  readonly ways?: number;
}

/** How many real Schedules these Sections stand for. */
export function waysOf(picks: readonly Section[]): number {
  return picks.reduce((product, { ways = 1 }) => product * ways, 1);
}
