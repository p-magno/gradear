import type { Meeting } from "../../engine/section";
import { type WeekMask, weekOf } from "../../engine/week-mask";

export interface UnbMeetingTimes {
  readonly meetings: readonly Meeting[];
  readonly week: WeekMask;
}

/** UnB's timetable, in the order of the day. The position is the block number. */
const TIMETABLE = [
  ["M1", "08:00", "08:55"],
  ["M2", "08:55", "09:50"],
  ["M3", "10:00", "10:55"],
  ["M4", "10:55", "11:50"],
  ["M5", "12:00", "12:55"],
  ["T1", "12:55", "13:50"],
  ["T2", "14:00", "14:55"],
  ["T3", "14:55", "15:50"],
  ["T4", "16:00", "16:55"],
  ["T5", "16:55", "17:50"],
  ["T6", "18:00", "18:55"],
  ["N1", "19:00", "19:50"],
  ["N2", "19:50", "20:40"],
  ["N3", "20:50", "21:40"],
  ["N4", "21:40", "22:30"],
] as const;

/** The hours of each block of a day, for drawing the week. */
export const DAY_BLOCKS = TIMETABLE.map(([, starts, ends]) => ({
  starts,
  ends,
}));

/** Weekdays (2 is Monday, 7 is Saturday), the shift and its blocks: "24T23". */
const CODE = /^([2-7]+)(?:(M)([1-5]+)|(T)([1-6]+)|(N)([1-4]+))$/;

function readCode(code: string): Meeting[] {
  const match = CODE.exec(code);
  if (!match) throw new Error(`Unknown meeting time "${code}"`);
  const [days, shift, numbers] = match.slice(1).filter(Boolean);
  return [...days].flatMap((day) =>
    TIMETABLE.flatMap(([slot, starts, ends], block) =>
      slot[0] === shift && numbers.includes(slot[1])
        ? [{ day: Number(day) - 2, block, starts, ends }]
        : [],
    ),
  );
}

/**
 * Reads the Meeting times of a Section as SIGAA writes them, such as "35M5 35T1".
 * A code it does not know is an error: skipping it would show a Schedule with a
 * hidden clash.
 */
export function parseMeetingTimes(text: string): UnbMeetingTimes {
  const codes = text.toUpperCase().split(/\s+/).filter(Boolean);
  if (codes.length === 0) throw new Error("No meeting time to read");
  const byMoment = new Map(
    codes.flatMap(readCode).map((m) => [m.day * 100 + m.block, m] as const),
  );
  const meetings = [...byMoment]
    .sort(([a], [b]) => a - b)
    .map(([, meeting]) => meeting);
  return { meetings, week: weekOf(meetings) };
}

/** The other way round: the hours of the blocks marked on a week. */
export function meetingsOf(week: WeekMask): Meeting[] {
  return week.flatMap((taken, day) =>
    DAY_BLOCKS.flatMap((hours, block) =>
      (taken & (1 << block)) === 0 ? [] : [{ day, block, ...hours }],
    ),
  );
}
