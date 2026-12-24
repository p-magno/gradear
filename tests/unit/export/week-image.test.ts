// @vitest-environment jsdom
import { describe, expect, it } from "vitest";
import {
  DAY_BLOCKS,
  parseMeetingTimes,
} from "../../../src/adapters/unb/meeting-time";
import type { Section } from "../../../src/engine/section";
import { weekSvg } from "../../../src/export/week-image";
import { DAY_NAMES } from "../../../src/text/format";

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

/** The picture as whoever opens it gets it: it has to be a well-formed SVG. */
function picture(
  picks: readonly Section[],
  names: ReadonlyMap<string, string> = new Map(),
  title = "Minha grade",
) {
  const document = new DOMParser().parseFromString(
    weekSvg(picks, names, title),
    "image/svg+xml",
  );
  const svg = document.documentElement;
  expect(svg.namespaceURI).toBe("http://www.w3.org/2000/svg");
  const number = (node: Element, name: string) =>
    Number(node.getAttribute(name));
  const texts = [...svg.querySelectorAll("text")].map((node) => ({
    value: node.textContent!,
    x: number(node, "x"),
    y: number(node, "y"),
    fill: node.getAttribute("fill"),
  }));
  const boxes = [...svg.querySelectorAll("rect[rx]")].map((node) => {
    const x = number(node, "x");
    const y = number(node, "y");
    const width = number(node, "width");
    const height = number(node, "height");
    return {
      x,
      y,
      width,
      height,
      fill: node.getAttribute("fill")!,
      texts: texts.filter(
        (text) =>
          text.x > x && text.x < x + width && text.y > y && text.y < y + height,
      ),
    };
  });
  const text = (value: string) => {
    const found = texts.find((one) => one.value === value);
    expect(found, value).toBeDefined();
    return found!;
  };
  return {
    svg,
    texts,
    boxes,
    text,
    width: number(svg, "width"),
    height: number(svg, "height"),
    lines: [...svg.querySelectorAll("line")].map((line) => number(line, "y1")),
    hours: DAY_BLOCKS.map(({ starts }) => starts).filter((starts) =>
      texts.some((one) => one.value === starts),
    ),
  };
}

/** The contrast of white text on a colour, as WCAG measures it. */
function contrastWithWhite(colour: string) {
  const [r, g, b] = [1, 3, 5]
    .map((at) => parseInt(colour.slice(at, at + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 1.05 / (0.2126 * r + 0.7152 * g + 0.0722 * b + 0.05);
}

const of = (course: string, times: string): Section => ({
  ...section(times),
  course,
});

describe("where a class sits in the picture", () => {
  it("is under its day and beside the hour it starts, as tall as it lasts", () => {
    const { boxes, text, lines } = picture([
      of("TST0001", "2M12"),
      of("TST0002", "4T3"),
    ]);
    const [monday, wednesday] = boxes;
    const rowOf = (block: number) => {
      const hour = text(DAY_BLOCKS[block].starts);
      const next = text(DAY_BLOCKS[block + 1].starts);
      return { hour, height: next.y - hour.y };
    };
    for (const [box, day, block, blocks] of [
      [monday, 0, parseMeetingTimes("2M1").meetings[0].block, 2],
      [wednesday, 2, parseMeetingTimes("4T3").meetings[0].block, 1],
    ] as const) {
      const { hour, height } = rowOf(block);
      const label = text(DAY_NAMES[day]);
      expect(label.x).toBeGreaterThan(box.x);
      expect(label.x).toBeLessThan(box.x + box.width);
      expect(label.y).toBeLessThan(box.y);
      expect(hour.y).toBeGreaterThan(box.y);
      expect(hour.y).toBeLessThan(box.y + height);
      expect(hour.x).toBeLessThan(box.x);
      expect(box.height).toBeGreaterThan((blocks - 1) * height);
      expect(box.height).toBeLessThanOrEqual(blocks * height);
      expect(lines.some((y) => y <= box.y && box.y - y < 5)).toBe(true);
    }
  });
  it("never covers the next day, and everything fits inside", () => {
    const { boxes, width, height } = picture([section("234567N4")]);
    expect(boxes).toHaveLength(DAY_NAMES.length);
    boxes.forEach((box, i) => {
      expect(box.x + box.width).toBeLessThan(boxes[i + 1]?.x ?? width);
      expect(box.y + box.height).toBeLessThan(height);
    });
  });
  it("shows the hours down to the last class, and never fewer than ten", () => {
    const blocks = DAY_BLOCKS.map(({ starts }) => starts);
    const short = picture([section("2M1")]);
    expect(short.hours).toEqual(blocks.slice(0, 10));
    expect(short.lines).toHaveLength(10);
    const late = picture([section("2N4")]);
    const last = parseMeetingTimes("2N4").meetings[0].block;
    expect(late.hours).toEqual(blocks.slice(0, last + 1));
    expect(picture([]).hours).toEqual(blocks.slice(0, 10));
  });
});

describe("what a class says in the picture", () => {
  const named = (name: string) => new Map([["TST0001", name]]);
  const inside = (picks: readonly Section[], names?: Map<string, string>) =>
    picture(picks, names).boxes[0].texts.map(({ value }) => value);

  it("has the name, the Section and the place, in white", () => {
    const { boxes } = picture([section("2M12")], named("Redes"));
    expect(boxes[0].texts.map(({ value }) => value)).toEqual([
      "Redes",
      "T01 · Gama, sala S1",
    ]);
    for (const text of boxes[0].texts) expect(text.fill).toBe("#ffffff");
  });
  it("falls back to the code, and leaves a short class with the name only", () => {
    expect(inside([section("2M1")])).toEqual(["TST0001"]);
  });
  it("cuts what does not fit, and only that", () => {
    const fits = "Nome de vinte e um ca";
    expect(inside([section("2M1")], named(fits))).toEqual([fits]);
    expect(inside([section("2M1")], named(`${fits}r`))).toEqual([
      "Nome de vinte e um c…",
    ]);
    const [, place] = inside([
      { ...section("2M12"), room: "Laboratório de Redes 12" },
    ]);
    expect(place).toMatch(/^T01 · Gama.*…$/);
    expect(place.length).toBeLessThanOrEqual(26);
  });
  it("leaves the Professor and the seats out of what is sent around", () => {
    const { svg } = picture([
      {
        ...section("2M12"),
        professors: ["FULANO INVENTADO"],
        seats: { offered: 987654, taken: 876543 },
      },
    ]);
    const sent = new XMLSerializer().serializeToString(svg);
    expect(sent).not.toMatch(/FULANO|987654|876543/i);
  });
  it("puts the title and the days on the picture, over a white page", () => {
    const { svg, text, width } = picture([], new Map(), "Grade 2031.1");
    expect(text("Grade 2031.1").fill).toBe("#ffffff");
    for (const day of DAY_NAMES) expect(text(day).x).toBeLessThan(width);
    expect(svg.querySelector("rect")?.getAttribute("fill")).toBe("#ffffff");
    expect(svg.getAttribute("viewBox")).toBe(
      `0 0 ${width} ${svg.getAttribute("height")}`,
    );
  });
});

describe("the colours of the classes", () => {
  it("is one per course, readable behind white text, even past seven courses", () => {
    const courses = Array.from({ length: 8 }, (_, i) => `TST000${i}`);
    const { boxes } = picture(courses.map((code) => of(code, "24M1")));
    const colours = boxes.map(({ fill }) => fill);
    for (const colour of colours) {
      expect(contrastWithWhite(colour)).toBeGreaterThanOrEqual(4.5);
    }
    courses.forEach((_, i) => {
      expect(colours[2 * i]).toBe(colours[2 * i + 1]);
    });
    expect(new Set(colours.slice(0, 14)).size).toBe(7);
    expect(colours.slice(14)).toEqual(colours.slice(0, 2));
  });
});
