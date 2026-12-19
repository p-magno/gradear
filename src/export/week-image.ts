import { DAY_BLOCKS } from "../adapters/unb/meeting-time";
import type { Section } from "../engine/section";
import { DAY_NAMES, describePlace, spansOf } from "../text/format";

const COLORS = [
  "#2563a6",
  "#1f7a4c",
  "#8f5614",
  "#9b2c2c",
  "#6441b5",
  "#1e6e70",
  "#a13d63",
];
const LEFT = 70;
const TOP = 90;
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
    `<text x="${x}" y="${y}" font-size="${size}" font-family="sans-serif" ${extra}>${xml(value)}</text>`;
  return [
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="0 0 ${width} ${height}">`,
    `<rect width="100%" height="100%" fill="#ffffff"/>`,
    label(20, 40, 26, title, `font-weight="700" fill="#1d1f24"`),
    ...DAY_NAMES.map((day, i) =>
      label(LEFT + i * COLUMN + 10, TOP - 14, 16, day, `fill="#525660"`),
    ),
    ...DAY_BLOCKS.slice(0, lastBlock + 1).flatMap(({ starts }, row) => [
      `<line x1="${LEFT}" y1="${TOP + row * ROW}" x2="${width - 20}" y2="${TOP + row * ROW}" stroke="#dfdcd2"/>`,
      label(10, TOP + row * ROW + 18, 14, starts, `fill="#525660"`),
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
