import { describe, expect, it } from "vitest";
import { Best } from "../../../src/engine/best";

const item = (score: number, name = String(score)) => ({ score, name });

function keep(limit: number, ...scores: number[]) {
  const best = new Best<{ score: number; name: string }>(limit);
  for (const score of scores) best.add(item(score));
  return best.sorted().map(({ score }) => score);
}

describe("Best", () => {
  it("keeps the highest ones when they arrive from best to worst", () => {
    expect(keep(4, 4, 3, 2, 1, 5)).toEqual([5, 4, 3, 2]);
  });
  it("does not let a worse item in once it is full", () => {
    expect(keep(2, 8, 9, 1)).toEqual([9, 8]);
  });
  it("keeps the one that came first when a later one only ties it", () => {
    const best = new Best<{ score: number; name: string }>(1);
    best.add(item(7, "first"));
    expect(best.admits(7)).toBe(false);
    best.add(item(7, "second"));
    expect(best.sorted()).toEqual([item(7, "first")]);
  });
  it("says how many items it was asked to keep when it cannot", () => {
    expect(() => new Best(2.5)).toThrow(RangeError);
    expect(() => new Best(2.5)).toThrow("2.5");
  });
});
