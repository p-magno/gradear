import { describe, expect, it } from "vitest";
import {
  grooveRings,
  waveBars,
  waveRange,
} from "../../../src/app/result/geometry";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";
import type { Section } from "../../../src/engine/section";

const section = (times: string): Section => ({
  course: "TST0001",
  id: "01",
  campus: "gama",
  room: null,
  seats: null,
  professors: [],
  ...parseMeetingTimes(times),
});

describe("grooveRings", () => {
  const parts = [
    { max: 40, points: 30 },
    { max: 20, points: 20 },
    { max: 10, points: 0 },
  ];
  it("draws a longer arc for a bigger weight, on one common scale", () => {
    const rings = grooveRings(parts);
    expect(rings[0].length / 40).toBeCloseTo(rings[1].length / 20, 5);
    expect(rings[0].length).toBeGreaterThan(rings[1].length);
  });
  it("fills the arc by the share of points won", () => {
    const [a, b, c] = grooveRings(parts);
    expect(a.lit).toBeCloseTo(a.length * 0.75, 5);
    expect(b.lit).toBeCloseTo(b.length, 5);
    expect(c.lit).toBe(0);
  });
  it("never lets an arc run over its own circle", () => {
    for (const ring of grooveRings(parts)) {
      expect(ring.length).toBeLessThanOrEqual(2 * Math.PI * ring.radius);
    }
  });
  it("puts each groove inside the previous one", () => {
    const radii = grooveRings(parts).map(({ radius }) => radius);
    expect(radii).toEqual([...radii].sort((a, b) => b - a));
  });
});

describe("waveRange", () => {
  it("stops at 18:00 without night classes and reaches 22:30 with them", () => {
    expect(waveRange([section("2M12")])).toEqual([480, 1080]);
    expect(waveRange([section("2M12"), section("3N4")])).toEqual([480, 1350]);
  });
});

describe("waveBars", () => {
  it("is quiet where there is no class and loud inside one", () => {
    const bars = waveBars([{ starts: 480, ends: 590 }], 480, 1080, 10);
    expect(bars).toHaveLength(10);
    expect(bars[0]).toBeGreaterThan(bars[9]);
    expect(Math.min(...bars.slice(5))).toBe(bars[9]);
  });
  it("is quiet all through a free day", () => {
    expect(new Set(waveBars([], 480, 1080, 10)).size).toBe(1);
  });
});
