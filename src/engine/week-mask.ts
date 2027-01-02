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

function perDay(
  a: WeekMask,
  b: WeekMask,
  join: (a: number, b: number) => number,
): WeekMask {
  return a.map((taken, day) => join(taken, b[day])) as unknown as WeekMask;
}

/** The blocks in either week. */
export function unite(a: WeekMask, b: WeekMask): WeekMask {
  return perDay(a, b, (x, y) => x | y);
}

/** The blocks in both weeks. */
export function intersect(a: WeekMask, b: WeekMask): WeekMask {
  return perDay(a, b, (x, y) => x & y);
}

/** The blocks of the first week that the second one does not have. */
export function subtract(a: WeekMask, b: WeekMask): WeekMask {
  return perDay(a, b, (x, y) => x & ~y);
}

/** How many blocks of the week are taken. */
export function blocksIn(week: WeekMask): number {
  let blocks = 0;
  for (const taken of week) {
    // Each step turns off the lowest bit still on.
    for (let left = taken; left !== 0; left &= left - 1) blocks += 1;
  }
  return blocks;
}
