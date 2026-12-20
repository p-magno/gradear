import { DAY_BLOCKS } from "../adapters/unb/meeting-time";
import type { Section } from "../engine/section";
import { DAY_NAMES, describePlace, spansOf } from "../text/format";

/** The category colors of the design system, deep enough for white text (4.5:1). */
const COLORS = [
  "#2a5fae",
  "#6d3fa8",
  "#9a4f1b",
  "#07695c",
  "#9a3562",
  "#5b6a12",
  "#3d5a7d",
];
const FONT = "IBM Plex Sans, sans-serif";
const HEADER = 64;
const LEFT = 70;
const TOP = 120;
const COLUMN = 180;
const ROW = 44;

function xml(text: string): string {
  return text.replace(/[&<>"]/g, (c) => `&#${c.charCodeAt(0)};`);
}

function cut(text: string, length: number): string {
  return text.length > length ? `${text.slice(0, length - 1)}…` : text;
}

/** The week as an SVG picture, ready to become a PNG to send to a friend. */
export function weekSvg(
  picks: readonly Section[],
  names: ReadonlyMap<string, string>,
  title: string,
): string {
  const classes = picks.flatMap((section, i) =>
    spansOf(section.meetings).map((span) => ({
      ...span,
      section,
      color: COLORS[i % COLORS.length],
    })),
  );
  const lastBlock = Math.max(9, ...classes.map(({ last }) => last));
  const width = LEFT + DAY_NAMES.length * COLUMN + 20;
  const height = TOP + (lastBlock + 1) * ROW + 20;
  const label = (
    x: number,
    y: number,
    size: number,
    value: string,
    extra = "",
  ) =>
    `<text x="${x}" y="${y}" font-size="${size}" font-family="${FONT}" ${extra}>${xml(value)}</text>`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<rect width="100%" height="100%" fill="#ffffff"/>`,
    `<rect width="100%" height="${HEADER}" fill="#123d32"/>`,
    label(20, 41, 26, title, `font-weight="700" fill="#ffffff"`),
    ...DAY_NAMES.map((day, i) =>
      label(LEFT + i * COLUMN + 10, TOP - 12, 16, day, `fill="#52655d"`),
    ),
    ...DAY_BLOCKS.slice(0, lastBlock + 1).flatMap(({ starts }, row) => [
      `<line x1="${LEFT}" y1="${TOP + row * ROW}" x2="${width - 20}" y2="${TOP + row * ROW}" stroke="#dce4df"/>`,
      label(10, TOP + row * ROW + 18, 14, starts, `fill="#52655d"`),
    ]),
    ...classes.map(({ day, first, last, section, color }) => {
      const x = LEFT + day * COLUMN + 4;
      const y = TOP + first * ROW + 2;
      const h = (last - first + 1) * ROW - 4;
      const name = names.get(section.course) ?? section.course;
      return [
        `<rect x="${x}" y="${y}" width="${COLUMN - 8}" height="${h}" rx="6" fill="${color}"/>`,
        label(
          x + 8,
          y + 20,
          15,
          cut(name, 21),
          `font-weight="600" fill="#ffffff"`,
        ),
        h > ROW &&
          label(
            x + 8,
            y + 40,
            13,
            cut(`T${section.id} · ${describePlace(section)}`, 26),
            `fill="#ffffff"`,
          ),
      ]
        .filter(Boolean)
        .join("");
    }),
    "</svg>",
  ].join("\n");
}
