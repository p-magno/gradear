import type { WeekBlock, WeekMask } from "./week-mask";

export interface Meeting extends WeekBlock {
  /** "HH:MM", always two digits, so the text sorts like the clock. */
  readonly starts: string;
  readonly ends: string;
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
}
