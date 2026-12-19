/**
 * The blocks a Section takes, as one whole number per weekday (Monday first).
 * Bit n is on when the n-th block of that day is taken, so finding a time clash
 * costs one `&` per day, however many Meeting times there are (ADR 0004).
 */
export type WeekMask = readonly [
  number,
  number,
  number,
  number,
  number,
  number,
];

export interface WeekBlock {
  /** 0 is Monday, 5 is Saturday. */
  readonly day: number;
  /** 0 is the first block of the day. */
  readonly block: number;
}

/** `&` works on 32-bit integers and the last bit is the sign. */
const MAX_BLOCKS = 31;

export const EMPTY_WEEK: WeekMask = Object.freeze([0, 0, 0, 0, 0, 0] as const);

function isIndex(value: number, limit: number): boolean {
  return Number.isInteger(value) && value >= 0 && value < limit;
}

export function weekOf(blocks: Iterable<WeekBlock>): WeekMask {
  const week: [...WeekMask] = [...EMPTY_WEEK];
  for (const { day, block } of blocks) {
    if (!isIndex(day, EMPTY_WEEK.length) || !isIndex(block, MAX_BLOCKS)) {
      throw new RangeError(`No block ${block} on day ${day} of the week`);
    }
    week[day] |= 1 << block;
  }
  return week;
}

export function clashes(a: WeekMask, b: WeekMask): boolean {
  return a.some((taken, day) => (taken & b[day]) !== 0);
}
