import { describe, expect, it } from "vitest";
import {
  type WeekMask,
  EMPTY_WEEK,
  blocksIn,
  clashes,
  intersect,
  subtract,
  unite,
  weekOf,
} from "../../../src/engine/week-mask";

describe("weekOf", () => {
  it("turns on one bit per taken block, on its own weekday", () => {
    const week = weekOf([
      { day: 0, block: 0 },
      { day: 0, block: 3 },
      { day: 5, block: 1 },
    ]);
    expect(week).toEqual([0b1001, 0, 0, 0, 0, 0b10]);
  });
  it("is an empty week when there is no block", () => {
    expect(weekOf([])).toEqual(EMPTY_WEEK);
  });
  it.each([
    { day: -1, block: 0 },
    { day: 6, block: 0 },
    { day: 0.5, block: 0 },
    { day: 0, block: -1 },
    { day: 0, block: 31 },
    { day: 0, block: 1.5 },
  ])("rejects a block outside the week: %o", (block) => {
    expect(() => weekOf([block])).toThrow(RangeError);
  });
  it("names the block and the day it rejects", () => {
    expect(() => weekOf([{ day: 6, block: 3 }])).toThrow(
      "No block 3 on day 6 of the week",
    );
  });
});

describe("WeekMask", () => {
  it("always has six days, so a missing Saturday never reads as free", () => {
    // @ts-expect-error: five days are not a week
    const fiveDays: WeekMask = [0, 0, 0, 0, 0];
    expect(fiveDays).toHaveLength(5);
    expect(weekOf([])).toHaveLength(6);
  });
});

describe("clashes", () => {
  const mondayFirst = weekOf([{ day: 0, block: 0 }]);

  it("is true when both weeks take the same block of the same day", () => {
    const mondayFirstTwo = weekOf([
      { day: 0, block: 0 },
      { day: 0, block: 1 },
    ]);
    expect(clashes(mondayFirst, mondayFirstTwo)).toBe(true);
  });
  it("is false for the same block on another day", () => {
    expect(clashes(mondayFirst, weekOf([{ day: 1, block: 0 }]))).toBe(false);
  });
  it("is false for the next block of the same day", () => {
    expect(clashes(mondayFirst, weekOf([{ day: 0, block: 1 }]))).toBe(false);
  });
  it("sees a clash on the last day of the week", () => {
    const saturday = weekOf([{ day: 5, block: 14 }]);
    expect(clashes(saturday, saturday)).toBe(true);
  });
});

describe("two weeks together", () => {
  const morning = weekOf([
    { day: 0, block: 0 },
    { day: 0, block: 1 },
    { day: 3, block: 4 },
  ]);
  const other = weekOf([
    { day: 0, block: 1 },
    { day: 5, block: 14 },
  ]);

  it("unites, intersects and subtracts block by block", () => {
    expect(unite(morning, other)).toEqual([0b11, 0, 0, 0b10000, 0, 1 << 14]);
    expect(intersect(morning, other)).toEqual([0b10, 0, 0, 0, 0, 0]);
    expect(subtract(morning, other)).toEqual([0b1, 0, 0, 0b10000, 0, 0]);
  });
  it("counts the blocks taken", () => {
    expect(blocksIn(EMPTY_WEEK)).toBe(0);
    expect(blocksIn(morning)).toBe(3);
    expect(blocksIn(unite(morning, other))).toBe(4);
  });
});
