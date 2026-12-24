import { describe, expect, it } from "vitest";
import {
  daySpans,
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
  it("leaves room between two grooves, each 14 wide", () => {
    const [a, b, c] = grooveRings(parts).map(({ radius }) => radius);
    expect(a - b).toBeGreaterThanOrEqual(14);
    expect(b - c).toBeGreaterThanOrEqual(14);
  });
  it("brings many grooves close to the label, never under it", () => {
    const many = Array.from({ length: 12 }, () => ({ max: 10, points: 5 }));
    const innerEdge = grooveRings(many)[11].radius - 7;
    expect(innerEdge).toBeGreaterThanOrEqual(80);
    expect(innerEdge).toBeLessThan(90);
  });
  it("lets the groove with the least room go almost all the way round", () => {
    const shares = grooveRings(parts).map(
      ({ length, radius }) => length / (2 * Math.PI * radius),
    );
    expect(Math.max(...shares)).toBeGreaterThan(0.8);
    expect(Math.max(...shares)).toBeLessThan(1);
  });
  it("starts the first groove at the top and the others well apart", () => {
    const [a, b, c] = grooveRings(parts).map(({ angle }) => angle);
    expect(a).toBe(-90);
    // Around the circle: 270 is the same place as -90.
    const apart = (from: number, to: number) => {
      const turn = Math.abs(to - from) % 360;
      return Math.min(turn, 360 - turn);
    };
    expect(apart(a, b)).toBeGreaterThan(15);
    expect(apart(b, c)).toBeGreaterThan(15);
    expect(apart(a, c)).toBeGreaterThan(15);
  });
});

describe("waveRange", () => {
  it("stops at 18:00 without night classes and reaches 22:30 with them", () => {
    expect(waveRange([section("2M12")])).toEqual([480, 1080]);
    expect(waveRange([section("2M12"), section("3N4")])).toEqual([480, 1350]);
  });
  it("shows the night for a course with one class by day and one at night", () => {
    expect(waveRange([section("2M12 3N4")])).toEqual([480, 1350]);
  });
  it("counts the class of 18:00 as night", () => {
    expect(waveRange([section("2T6")])).toEqual([480, 1350]);
  });
});

describe("daySpans", () => {
  it("gives the classes of that day alone, from the first to the last", () => {
    const picks = [section("2T23 3M12"), section("2N12"), section("2M12")];
    expect(daySpans(picks, 0)).toEqual([
      { starts: 480, ends: 590 },
      { starts: 840, ends: 950 },
      { starts: 1140, ends: 1240 },
    ]);
    expect(daySpans(picks, 1)).toEqual([{ starts: 480, ends: 590 }]);
    expect(daySpans(picks, 2)).toEqual([]);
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
  it("draws each class at its own hour, with silence before and after", () => {
    // One bar for each hour from 8:00, read at the half hour.
    const classes = [
      { starts: 540, ends: 600 },
      { starts: 840, ends: 960 },
    ];
    const bars = waveBars(classes, 480, 1080, 10);
    const silence = waveBars([], 480, 1080, 1)[0];
    expect(bars.map((bar) => bar > silence)).toEqual(
      [8, 9, 10, 11, 12, 13, 14, 15, 16, 17].map((h) =>
        [9, 14, 15].includes(h),
      ),
    );
  });
  it("counts the minute a class starts, and not the one it ends", () => {
    const [before, start, middle, end] = waveBars(
      [{ starts: 495, ends: 515 }],
      480,
      520,
      4,
    );
    const silence = waveBars([], 480, 520, 1)[0];
    expect(before).toBe(silence);
    expect(start).toBeGreaterThan(silence);
    expect(middle).toBeGreaterThan(silence);
    expect(end).toBe(silence);
  });
  it("swells to the middle of the class and fades, inside the drawing", () => {
    const bars = waveBars([{ starts: 480, ends: 600 }], 480, 600, 60);
    const mean = (part: number[]) =>
      part.reduce((sum, bar) => sum + bar, 0) / part.length;
    const middle = mean(bars.slice(20, 40));
    expect(middle).toBeGreaterThan(mean(bars.slice(0, 20)));
    expect(middle).toBeGreaterThan(mean(bars.slice(40)));
    // The drawing is 60 high.
    expect(Math.max(...bars)).toBeLessThanOrEqual(60);
    expect(Math.max(...bars)).toBeGreaterThan(40);
  });
});
