/**
 * The blocks a Section takes, as one whole number per weekday (Monday first).
 * Bit n is on when the n-th block of that day is taken, so finding a time clash
 * costs one `&` per day, however many Meeting times there are (ADR 0004).
 */
export type WeekMask = readonly number[];

export interface WeekBlock {
  /** 0 is Monday, 5 is Saturday. */
  day: number;
  /** 0 is the first block of the day. */
  block: number;
}

const DAYS = 6;
/** `&` works on 32-bit integers and the last bit is the sign. */
const MAX_BLOCKS = 31;

export const EMPTY_WEEK: WeekMask = Object.freeze(Array<number>(DAYS).fill(0));

function isIndex(value: number, limit: number): boolean {
  return Number.isInteger(value) && value >= 0 && value < limit;
}

export function weekOf(blocks: Iterable<WeekBlock>): WeekMask {
  const week = [...EMPTY_WEEK];
  for (const { day, block } of blocks) {
    if (!isIndex(day, DAYS) || !isIndex(block, MAX_BLOCKS)) {
      throw new RangeError(`No block ${block} on day ${day} of the week`);
    }
    week[day] |= 1 << block;
  }
  return week;
}

export function clashes(a: WeekMask, b: WeekMask): boolean {
  return a.some((taken, day) => (taken & b[day]) !== 0);
}
