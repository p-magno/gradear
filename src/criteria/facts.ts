import type { Meeting, Section } from "../engine/section";

/** A Schedule seen day by day, so that each Criterion does not sort it again. */
export interface Facts {
  readonly picks: readonly Section[];
  /** Monday to Saturday, each day in the order of the clock. */
  readonly days: readonly (readonly DayMeeting[])[];
}

export interface DayMeeting extends Meeting {
  readonly course: string;
}

export function factsOf(picks: readonly Section[]): Facts {
  const days: DayMeeting[][] = [[], [], [], [], [], []];
  for (const { course, meetings } of picks) {
    for (const meeting of meetings)
      days[meeting.day].push({ ...meeting, course });
  }
  for (const day of days) day.sort((a, b) => a.block - b.block);
  return { picks, days };
}
