import { describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";
import type { Section } from "../../../src/engine/section";
import { weekSvg } from "../../../src/export/week-image";

const section = (times: string): Section => ({
  course: "TST0001",
  id: "01",
  campus: "gama",
  room: "S1",
  seats: null,
  professors: [],
  ...parseMeetingTimes(times),
});

describe("weekSvg", () => {
  it("draws one box per class and escapes the names", () => {
    const svg = weekSvg(
      [section("35T23")],
      new Map([["TST0001", "Redes <1> & Cia"]]),
      "Grade",
    );
    expect(svg.match(/rx="6"/g)).toHaveLength(2);
    expect(svg).toContain("Redes &#60;1&#62; &#38; Cia");
    expect(svg).not.toContain("<1>");
  });
  it("grows down to the evening only when there is an evening class", () => {
    const height = (times: string) =>
      Number(
        /height="(\d+)"/.exec(weekSvg([section(times)], new Map(), ""))?.[1],
      );
    expect(height("2N4")).toBeGreaterThan(height("2M1"));
  });
});

describe("weekSvg look", () => {
  it("wears the design system: the header in the colour of the identity and the app font", () => {
    const svg = weekSvg([section("2M1")], new Map(), "Minha grade");
    expect(svg).toContain('fill="#431029"');
    expect(svg).toContain("IBM Plex Sans");
  });
});
