import type { WeekBlock, WeekMask } from "./week-mask";

export interface Meeting extends WeekBlock {
  /** "HH:MM", always two digits, so the text sorts like the clock. */
  readonly starts: string;
  readonly ends: string;
}

/** One offering of a Course, reduced to what decides whether a Schedule is possible. */
export interface Section {
  readonly id: string;
  readonly campus: string;
  readonly meetings: readonly Meeting[];
  readonly week: WeekMask;
}
