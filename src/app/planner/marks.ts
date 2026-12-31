import { DAY_BLOCKS } from "../../adapters/unb/meeting-time";
import type { Section } from "../../engine/section";
import type { WeekMask } from "../../engine/week-mask";
import { DAY_NAMES, type TimeSpan } from "../../text/format";

/** What the student says about an hour: it lowers the score, or no class can be there. */
export type Mark = "avoid" | "blocked";
export const MARK_NAMES: Record<Mark, string> = {
  avoid: "evitar",
  blocked: "não posso",
};

/** Marks these hours, or takes their mark off with null. */
export type OnMark = (at: WeekMask, as: Mark | null) => void;

/** A class on the calendar: the Section and the hours in a row it takes on one day. */
export interface DrawnClass extends TimeSpan {
  readonly section: Section;
  readonly name: string;
  readonly short: string;
  readonly color: number;
}

export function isOn(week: WeekMask, day: number, block: number): boolean {
  return (week[day] & (1 << block)) !== 0;
}

/** Where the evening starts on the calendar. */
export const EVENING = DAY_BLOCKS.findIndex(({ starts }) => starts >= "18:00");

/** "Segunda 08:00–09:50" */
export function hoursOf({
  day,
  starts,
  ends,
}: Pick<TimeSpan, "day" | "starts" | "ends">): string {
  return `${DAY_NAMES[day]} ${starts}–${ends}`;
}
