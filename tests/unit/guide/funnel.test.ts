import { describe, expect, it } from "vitest";
import { halfHeight, funnelPoints } from "../../../src/guide/funnel";

describe("halfHeight", () => {
  it("is thin for one schedule and full for all of them", () => {
    expect(halfHeight(1, 336)).toBeCloseTo(2.5);
    expect(halfHeight(336, 336)).toBeCloseTo(19.5);
  });
  it("grows with the logarithm, so 36 of 336 is not a tenth of the height", () => {
    const h = halfHeight(36, 336);
    expect(h).toBeGreaterThan(halfHeight(1, 336) + 0.5 * (19.5 - 2.5));
    expect(h).toBeLessThan(19.5);
  });
  it("never breaks on zero or on a single schedule in total", () => {
    expect(halfHeight(0, 336)).toBeCloseTo(2.5);
    expect(Number.isFinite(halfHeight(1, 1))).toBe(true);
  });
});

describe("funnelPoints", () => {
  it("draws only up to the stage and a ghost after it", () => {
    const { solid, ghost } = funnelPoints([336, 36, null, null, null], 1, 336);
    expect(solid.split(" ")).toHaveLength(2 * 3);
    expect(ghost).not.toBe("");
  });
  it("has no ghost on the last stage", () => {
    const { ghost } = funnelPoints([336, 36, 14, 14, 1], 4, 336);
    expect(ghost).toBe("");
  });
});
