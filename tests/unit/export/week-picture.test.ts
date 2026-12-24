import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";
import type { Section } from "../../../src/engine/section";
import {
  LOOKS,
  SHAPES,
  type Shape,
  type WeekPicture,
  weekPicture,
} from "../../../src/export/week-picture";
import { DAY_NAMES } from "../../../src/text/format";
import { widthOf } from "../../../src/text/short-name";

const section = (course: string, times: string): Section => ({
  course,
  id: "07",
  campus: "gama",
  room: "S10",
  seats: { offered: 987654, taken: 876543 },
  professors: ["FULANO INVENTADO"],
  ...parseMeetingTimes(times),
});
const NAMES = new Map([
  ["TST0001", "Redes"],
  ["TST0002", "Fundamentos de Arquitetura de Computadores"],
]);
const icon = () => ({
  paths: [["#ffffff", "M0 0h1v1H0Z"]] as const,
  wide: false,
});
const ALL = LOOKS.flatMap((look) => SHAPES.map((shape) => ({ look, shape })));
const draw = (
  picks: readonly Section[],
  style: (typeof ALL)[number],
  names: ReadonlyMap<string, string> = NAMES,
) => weekPicture({ picks, names, term: "2031.1", icon, ...style });

type Of<K extends Shape["kind"]> = Extract<Shape, { kind: K }>;
const only = <K extends Shape["kind"]>(picture: WeekPicture, kind: K) =>
  picture.shapes.filter((shape): shape is Of<K> => shape.kind === kind);
const words = (picture: WeekPicture) =>
  only(picture, "text")
    .map(({ value }) => value)
    .join(" ");

function luminance(colour: string) {
  const [r, g, b] = [1, 3, 5]
    .map((at) => parseInt(colour.slice(at, at + 2), 16) / 255)
    .map((c) => (c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4));
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
}
function contrast(a: string, b: string) {
  const [low, high] = [luminance(a), luminance(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

describe.each(ALL)("the picture of the week, $look and $shape", (style) => {
  const picks = [section("TST0001", "24M12"), section("TST0002", "7M1234")];

  it("has the size of its shape, the term, the address and an icon for each class", () => {
    const picture = draw(picks, style);
    expect([picture.width, picture.height]).toEqual(
      style.shape === "story" ? [1080, 1920] : [1600, 1000],
    );
    expect(words(picture)).toContain("2031.1");
    expect(words(picture)).toContain("gradear.com.br");
    expect(only(picture, "path")).toHaveLength(3);
  });

  it("never tells the professor or the seats, and a story has no section or room", () => {
    const told = words(draw(picks, style));
    expect(told).not.toMatch(/FULANO|987654|876543/i);
    if (style.shape === "story") expect(told).not.toMatch(/T07|S10|Gama/);
    else expect(told).toContain("T07 · S10");
  });

  it("says that the room is still open", () => {
    const told = words(draw([{ ...picks[0], room: null }], style));
    if (style.shape === "wide") expect(told).toContain("sala a definir");
    else expect(told).not.toContain("sala");
  });

  it("has a column for Saturday only when there is a class then", () => {
    const saturday = style.shape === "story" ? "Sáb" : "Sábado";
    expect(words(draw(picks, style))).toContain(saturday);
    expect(words(draw([picks[0]], style))).not.toContain(saturday);
  });

  it("is readable: every text stands out from what is behind it", () => {
    const eight = Array.from({ length: 8 }, (_, i) =>
      section(`TST000${i}`, `${(i % 5) + 2}${i < 5 ? "M12" : "T23"}`),
    );
    const picture = draw(eight, style);
    picture.shapes.forEach((text, at) => {
      if (text.kind !== "text") return;
      const y = text.y - text.size * 0.3;
      const behind = picture.shapes
        .slice(0, at)
        .filter(
          (shape): shape is Of<"box"> =>
            shape.kind === "box" &&
            shape.x <= text.x &&
            text.x <= shape.x + shape.width &&
            shape.y <= y &&
            y <= shape.y + shape.height,
        )
        .at(-1);
      expect(behind, text.value).toBeDefined();
      expect(contrast(text.fill, behind!.fill), text.value).toBeGreaterThan(
        4.5,
      );
    });
  });

  it("tells apart two courses that differ only in the number", () => {
    const names = new Map([
      ["TST0001", "Prática Médica 1"],
      ["TST0002", "Prática Médica 2"],
      ["TST0003", "Cálculo 1"],
      ["TST0004", "Cálculo 2"],
    ]);
    const week = [
      section("TST0001", "2M1"),
      section("TST0002", "3M1"),
      // The same hours, in different parts of the term.
      section("TST0003", "4N12"),
      section("TST0004", "4N12"),
    ];
    const lines = only(draw(week, style, names), "text")
      .filter(({ weight }) => weight === 600)
      .map(({ value }) => value);
    const ends = (number: string) =>
      lines.filter((line) => new RegExp(`(^| )${number}$`).test(line)).length;
    expect(ends("1")).toBe(2);
    expect(ends("2")).toBe(2);
  });

  it("tells the section and the room even of a class of one block", () => {
    for (const evening of [[], [section("TST0002", "4N4")]]) {
      const picture = draw([section("TST0001", "2M1"), ...evening], style);
      const told = only(picture, "text").filter(({ value }) =>
        value.startsWith("T07"),
      );
      expect(told).toHaveLength(
        style.shape === "wide" ? 1 + evening.length : 0,
      );
    }
  });

  it("does with an empty week and with a course without a name", () => {
    expect(words(draw([], style))).toContain("2031.1");
    expect(words(draw([section("XYZ1234", "2M12")], style, new Map()))).toMatch(
      /XYZ/,
    );
  });

  it("keeps the names inside the picture and not too small, whatever the week", async () => {
    const course = fc.record({
      name: fc.constantFrom(
        "Cálculo 1",
        "Fundamentos de Arquitetura de Computadores",
        "Humanidades e Cidadania",
        "Otorrinolaringologia",
        "Cálculo 2",
        "Prática Médica 1",
        "Sistemas de Banco de Dados 2",
        "Métodos Numéricos para Engenharia",
      ),
      days: fc.constantFrom("2", "24", "35", "7", "246"),
      hours: fc.constantFrom("M1", "M12", "M1234", "T23", "T6", "N12", "N34"),
    });
    await fc.assert(
      fc.property(
        fc.uniqueArray(course, {
          minLength: 1,
          maxLength: 8,
          selector: ({ name }) => name,
        }),
        (week) => {
          const names = new Map(week.map(({ name }, i) => [`TST${i}`, name]));
          const picture = draw(
            week.map(({ days, hours }, i) => section(`TST${i}`, days + hours)),
            style,
            names,
          );
          // Two may share the hours, in different parts of the term; three do not happen.
          const least = style.shape === "wide" ? 90 : 55;
          for (const { x, y, width, height } of picture.classes) {
            if (width < least) continue;
            for (const text of only(picture, "text")) {
              const inside =
                text.x >= x &&
                text.x <= x + width &&
                text.y > y &&
                text.y < y + height;
              if (!inside || text.value.length < 3) continue;
              const wide = widthOf(text.value) * text.size;
              const start =
                text.x - { left: 0, center: wide / 2, right: wide }[text.align];
              expect(start, text.value).toBeGreaterThanOrEqual(x);
              expect(start + wide, text.value).toBeLessThanOrEqual(x + width);
            }
          }
          for (const text of only(picture, "text")) {
            expect(text.size).toBeGreaterThanOrEqual(
              style.shape === "story" ? 20 : 16,
            );
            expect(text.value.trim()).not.toBe("");
            expect(text.x).toBeGreaterThan(0);
            expect(text.x).toBeLessThan(picture.width);
            expect(text.y).toBeLessThan(picture.height);
          }
        },
      ),
    );
  });
});

describe("where a class sits", () => {
  const boxesOf = (picks: Section[], at: (typeof ALL)[number]) =>
    draw(picks, at).classes;

  it("goes by the day and by the hour, as tall as it lasts", () => {
    for (const style of ALL) {
      const [short, long, late] = boxesOf(
        [
          section("TST0001", "2M12"),
          section("TST0002", "4M1234"),
          section("TST0003", "2T23"),
        ],
        style,
      );
      expect(short.x).toBeLessThan(long.x);
      expect(short.y).toBe(long.y);
      expect(long.height).toBeGreaterThan(short.height * 2);
      expect(late.x).toBe(short.x);
      expect(late.y).toBeGreaterThan(short.y + short.height);
    }
  });

  it("shows eight hours at least, so that a short day is not stretched", () => {
    for (const style of ALL) {
      const { shapes } = draw([section("TST0001", "2T23")], style);
      const hours = shapes.flatMap((shape) =>
        shape.kind === "text" && /^\d+h$/.test(shape.value)
          ? [parseInt(shape.value)]
          : [],
      );
      expect(Math.max(...hours) - Math.min(...hours)).toBe(8);
    }
  });

  it("puts side by side two sections that share the hours in different weeks", () => {
    for (const style of ALL) {
      const [one, other] = boxesOf(
        [section("TST0001", "2M12"), section("TST0002", "2M12")],
        style,
      );
      expect(one.x + one.width).toBeLessThanOrEqual(other.x);
      expect(one.width).toBe(other.width);
    }
  });

  it("keeps one colour for each course, of the seven", () => {
    const { classes } = draw(
      Array.from({ length: 8 }, (_, i) =>
        section(`TST${i}`, `24M${(i % 4) + 1}`),
      ),
      ALL[0],
    );
    const colours = new Set(classes.map(({ colour }) => colour));
    expect(colours.size).toBe(7);
    expect(classes[0].colour).toBe(classes[1].colour);
    expect(classes[14].colour).toBe(classes[0].colour);
  });
});

it("names the days of the week in full when there is room", () => {
  const told = words(draw([section("TST0001", "7M12")], ALL[0]));
  for (const day of DAY_NAMES) expect(told).toContain(day);
});
