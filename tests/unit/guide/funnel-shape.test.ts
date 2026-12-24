import { describe, expect, it } from "vitest";
import { funnelPoints, halfHeight } from "../../../src/guide/funnel";

/** The drawing is 100 wide and 40 high, with its axis at 20. */
const MIDDLE = 20;
const points = (polygon: string) =>
  polygon.split(" ").map((pair) => pair.split(",").map(Number));
/** A closed funnel: each point has its mirror on the other side of the axis. */
function expectMirrored(polygon: string) {
  const all = points(polygon);
  const top = all.slice(0, all.length / 2);
  const bottom = all.slice(all.length / 2).reverse();
  top.forEach(([x, y], i) => {
    expect(y).toBeLessThan(MIDDLE);
    expect(bottom[i][0]).toBe(x);
    expect(bottom[i][1]).toBeCloseTo(2 * MIDDLE - y);
  });
}

describe("the shape of the funnel", () => {
  // Drawn inside each test: the mutation run only counts what a test itself calls.
  const drawn = () => funnelPoints([336, 36, 4, null, null], 2, 336);

  it("is symmetric, from left to right, and narrows with the count", () => {
    const { solid } = drawn();
    expectMirrored(solid);
    const top = points(solid).slice(0, 4);
    expect(top[0]).toEqual([0, MIDDLE - halfHeight(336, 336)]);
    // Left to right, and each stage with fewer schedules is nearer the axis.
    for (let i = 1; i < top.length; i++) {
      expect(top[i][0]).toBeGreaterThan(top[i - 1][0]);
    }
    expect(top[2][1]).toBeGreaterThan(top[1][1]);
    expect(top[3][1]).toBeGreaterThan(top[2][1]);
    expect(top[2][1]).toBeCloseTo(MIDDLE - halfHeight(36, 336));
    expect(top[3][1]).toBeCloseTo(MIDDLE - halfHeight(4, 336));
  });

  it("shows the road ahead from where it stopped to a thin end", () => {
    const { solid, ghost } = drawn();
    expectMirrored(ghost);
    const [from, end] = points(ghost);
    expect(from).toEqual(points(solid)[3]);
    expect(end).toEqual([100, MIDDLE - halfHeight(1, 336)]);
  });
});
