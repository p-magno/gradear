import type { Section } from "../engine/section";
import { DAY_NAMES, plural, spansOf } from "../text/format";
import { narrowNames, shortNames, widthOf } from "../text/short-name";

export const LOOKS = ["calendar", "window"] as const;
export const SHAPES = ["wide", "story"] as const;
export type Look = (typeof LOOKS)[number];
export type PictureShape = (typeof SHAPES)[number];
export type PictureFile = "scene" | "brand";

/** What a painter puts on the picture, one over the other. */
export type Shape =
  | {
      readonly kind: "box";
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
      readonly fill: string;
      readonly radius: number;
    }
  | {
      readonly kind: "text";
      readonly x: number;
      readonly y: number;
      readonly size: number;
      readonly value: string;
      readonly fill: string;
      readonly weight: number;
      readonly align: "left" | "center" | "right";
      /** The voice of the calendar, in pixels. */
      readonly pixel: boolean;
      /** Read from the bottom up. */
      readonly turned: boolean;
    }
  | {
      readonly kind: "path";
      readonly x: number;
      readonly y: number;
      readonly scale: number;
      readonly paths: Icon["paths"];
    }
  | {
      readonly kind: "image";
      readonly file: PictureFile;
      readonly x: number;
      readonly y: number;
      readonly width: number;
      readonly height: number;
    };

/** The drawing of a course on a tile of 16 by 16. */
export interface Icon {
  readonly paths: readonly (readonly [paint: string, path: string])[];
  readonly wide: boolean;
}

interface Area {
  readonly x: number;
  readonly y: number;
  readonly width: number;
  readonly height: number;
}

interface Class extends Area {
  readonly section: Section;
  readonly colour: number;
}

export interface WeekPicture {
  readonly width: number;
  readonly height: number;
  readonly shapes: readonly Shape[];
  readonly classes: readonly Class[];
}

interface Request {
  readonly picks: readonly Section[];
  readonly names: ReadonlyMap<string, string>;
  readonly term: string;
  readonly look: Look;
  readonly shape: PictureShape;
  readonly icon: (course: string, name: string) => Icon | undefined;
}

/** The colours of the courses in the design system, deep enough for white text (4.5:1). */
const DEEP = [
  "#2a5fae",
  "#6d3fa8",
  "#9a4f1b",
  "#07695c",
  "#2f6f29",
  "#75600a",
  "#3d5a7d",
];
/** The same ones on paper: a stripe and the tile of the icon, over a pale block. */
const BRIGHT = [
  ["#3271ce", "#e0eaf8"],
  ["#8551c6", "#ede5f6"],
  ["#bb6226", "#f5e7de"],
  ["#0a8977", "#daedeb"],
  ["#3c8a35", "#e2ede1"],
  ["#97790c", "#efebda"],
  ["#4b6b8f", "#e4e9ee"],
] as const;
const INK = "#301823";
const MUTED = "#634f59";
const WINE = "#431029";
const WHITE = "#ffffff";
const BARK = "#39160c";
const PAPER = "#fffdf0";
const CREAM = "#ffedbd";
const SITE = "gradear.com.br";

const box = (
  x: number,
  y: number,
  width: number,
  height: number,
  fill: string,
  radius = 0,
): Shape => ({ kind: "box", x, y, width, height, fill, radius });

const text = (
  x: number,
  y: number,
  size: number,
  value: string,
  fill: string,
  extra: Partial<Extract<Shape, { kind: "text" }>> = {},
): Shape => ({
  kind: "text",
  x,
  y,
  size,
  value,
  fill,
  weight: 400,
  align: "left",
  pixel: false,
  turned: false,
  ...extra,
});

const image = (
  file: PictureFile,
  x: number,
  y: number,
  width: number,
  height: number,
): Shape => ({ kind: "image", file, x, y, width, height });

/** A box with its corners taken out in steps, as everything drawn in pixels here. */
const stepped = ({ x, y, width, height }: Area, step: number, fill: string) => [
  box(x + step, y, width - 2 * step, height, fill),
  box(x, y + step, width, height - 2 * step, fill),
];

/** The letters vary a little from the measures in `widthOf`. */
const fits = (value: string, size: number, width: number) =>
  widthOf(value) * size * 1.03 <= width;

/** What tells "Cálculo 1" from "Cálculo 2" stays when the rest is cut. */
const NUMBERED = /^(.*?)((?: (?:\d+|[IVX]+|\([TLP]\)))+)$/;

function cutTo(value: string, size: number, width: number): string {
  if (fits(value, size, width)) return value;
  const [, head = value, tail = ""] = NUMBERED.exec(value) ?? [];
  const mark = tail ? "." : "…";
  const cut = (end: number) =>
    `${head.slice(0, end).replace(/[ .…]+$/, "")}${mark}${tail}`;
  let end = head.length - 1;
  while (end > 1 && !fits(cut(end), size, width)) end -= 1;
  return cut(end);
}

/** The words in up to `most` lines, or nothing when they do not fit. */
function linesOf(value: string, size: number, width: number, most: number) {
  const lines: string[] = [];
  for (const word of value.split(" ")) {
    const joined = [...lines.slice(-1), word].join(" ");
    if (lines.length > 0 && fits(joined, size, width)) {
      lines[lines.length - 1] = joined;
    } else if (lines.length < most && fits(word, size, width)) {
      lines.push(word);
    } else return null;
  }
  return lines;
}

const LINE = 1.1;

/** The first of the names that fits, in the largest letters; the last one is cut if none does. */
function fitted(
  names: readonly string[],
  { width, height }: Pick<Area, "width" | "height">,
  largest: number,
  smallest: number,
) {
  for (const name of names) {
    for (let size = largest; size >= smallest; size -= 1) {
      const lines = linesOf(
        name,
        size,
        width,
        Math.floor(height / (size * LINE)),
      );
      if (lines) return { letters: size, lines, whole: true };
    }
  }
  const last = names[names.length - 1];
  return {
    letters: smallest,
    lines: [cutTo(last, smallest, width)],
    whole: false,
  };
}

const minutes = (time: string) =>
  Number(time.slice(0, 2)) * 60 + Number(time.slice(3));

/** The classes of the week with their day and their minutes, and who shares the time with them. */
function classesOf(picks: readonly Section[]) {
  const all = picks.flatMap((section, index) =>
    spansOf(section.meetings).map(({ day, starts, ends }) => ({
      section,
      colour: index % DEEP.length,
      day,
      from: minutes(starts),
      to: minutes(ends),
    })),
  );
  return all.map((one) => {
    // Sections of different parts of the term may have the same hours.
    const together = all.filter(
      ({ day, from, to }) => day === one.day && from < one.to && one.from < to,
    );
    return { ...one, place: together.indexOf(one), shared: together.length };
  });
}

const EMPTY_WEEK = [8 * 60, 18 * 60];
/** With fewer hours than these the classes would be tall and empty. */
const SHORTEST = 8 * 60;

interface Table {
  readonly area: Area;
  /** The room for the hours, on the left, and for the days, on top. */
  readonly left: number;
  readonly top: number;
  readonly days: number;
  readonly hours: number;
  readonly fill: string;
  readonly line: string;
  readonly story: boolean;
}

/** The days, the hours and where each class goes. */
function table(picks: readonly Section[], of: Table) {
  const { area, left, top, fill } = of;
  const found = classesOf(picks);
  const edges = found.length
    ? found.flatMap(({ from, to }) => [from, to])
    : EMPTY_WEEK;
  const first = Math.floor(Math.min(...edges) / 60) * 60;
  const last = Math.max(
    first + SHORTEST,
    Math.ceil(Math.max(...edges) / 60) * 60,
  );
  const days = found.some(({ day }) => day === 5) ? 6 : 5;
  const column = (area.width - left) / days;
  const minute = (area.height - top) / (last - first);
  const shapes: Shape[] = DAY_NAMES.slice(0, days).map((name, day) =>
    text(
      area.x + left + (day + 0.5) * column,
      area.y + top - of.days * 0.6,
      of.days,
      of.story ? name.slice(0, 3) : name,
      fill,
      { align: "center", weight: 600 },
    ),
  );
  for (let at = first; at <= last; at += 120) {
    const y = area.y + top + (at - first) * minute;
    shapes.push(
      box(area.x + left, y - 1, area.width - left, 2, of.line),
      text(
        area.x + left - 12,
        y + of.hours * 0.35,
        of.hours,
        `${at / 60}h`,
        fill,
        { align: "right" },
      ),
    );
  }
  const classes = found.map(
    ({ section, colour, day, from, to, place, shared }): Class => ({
      section,
      colour,
      x: area.x + left + (day + place / shared) * column + 4,
      y: area.y + top + (from - first) * minute + 2,
      width: column / shared - 8,
      height: (to - from) * minute - 4,
    }),
  );
  return { shapes, classes };
}

function iconAt(
  icon: Icon | undefined,
  x: number,
  y: number,
  size: number,
  tile?: string,
): Shape[] {
  if (!icon) return [];
  const inset = icon.wide || tile ? size / 16 : 0;
  return [
    ...(tile ? [box(x, y, size, size, tile, size * 0.22)] : []),
    {
      kind: "path",
      x: x + inset,
      y: y + inset,
      scale: (size - 2 * inset) / 16,
      paths: icon.paths,
    },
  ];
}

interface Told {
  /** From the whole name to the one for the narrowest column. */
  readonly names: readonly string[];
  readonly icon: Icon | undefined;
}

const placeOf = ({ id, room }: Section) =>
  `T${id} · ${room?.split(/ ?\/ ?/)[0] || "sala a definir"}`;

/** In a story: the icon over the name, and nothing that tells where the student will be. */
function storyClass(at: Class, { names, icon }: Told, paper: boolean) {
  const { x, y, width, height } = at;
  const left = paper ? 18 : 8;
  const inside = width - left - 8;
  const written = (size: number) => ({
    size,
    ...fitted(
      names.slice(1),
      { width: inside, height: height - size - 14 },
      32,
      size ? 25 : 21,
    ),
  });
  // A class of one block has no height for both, and the name matters more than the icon.
  const drawn = Math.min(height > 150 ? 62 : 36, inside);
  const withIcon = height < 80 ? null : written(drawn);
  const { size, letters, lines } = withIcon?.whole ? withIcon : written(0);
  return [
    ...(size
      ? iconAt(
          icon,
          paper ? x + left : x + (width - size) / 2,
          y + 8,
          size,
          paper ? BRIGHT[at.colour][0] : undefined,
        )
      : []),
    ...lines.map((line, i) =>
      text(
        paper ? x + left : x + width / 2,
        y + size + 9 + letters * (i * LINE + 0.85),
        letters,
        line,
        paper ? INK : WHITE,
        { weight: 600, align: paper ? "left" : "center" },
      ),
    ),
  ];
}

/** In the wide one: the icon beside the name, and the Section and the room under them. */
function wideClass(at: Class, { names, icon }: Told, paper: boolean) {
  const { x, y, width, height } = at;
  const fill = paper ? INK : WHITE;
  const left = paper ? 20 : 12;
  const inside = width - left - 10;
  const place = placeOf(at.section);
  // The Section and the room are always there: a low class gives up the icon first.
  if (height < 44) {
    // Half a column has no width for the room too.
    const told =
      inside < 130 ? `T${at.section.id}` : cutTo(place, 16, inside * 0.55);
    const taken = widthOf(told) * 16 * 1.03;
    const { letters, lines } = fitted(
      names,
      { width: inside - taken - 10, height: 20 },
      18,
      16,
    );
    const line = y + height / 2 + 6;
    return [
      text(x + left, line, letters, lines[0], fill, { weight: 600 }),
      text(x + width - 10, line, 16, told, fill, { align: "right" }),
    ];
  }
  const low = height <= 62;
  const tile = height > 80 ? 42 : 30;
  const size = low || inside < 130 ? 0 : tile;
  const gap = size ? size + 8 : 0;
  const { letters, lines } = fitted(
    names,
    { width: inside - gap, height: height - (low ? 24 : 36) },
    24,
    18,
  );
  return [
    ...(size
      ? iconAt(
          icon,
          x + left,
          y + 9,
          size,
          paper ? BRIGHT[at.colour][0] : undefined,
        )
      : []),
    ...lines.map((line, i) =>
      text(
        x + left + gap,
        y + (low ? 5 : 6) + letters * (i * LINE + 0.85),
        letters,
        line,
        fill,
        { weight: 600 },
      ),
    ),
    text(
      x + left,
      y + height - (low ? 9 : 14),
      low ? 16 : 18,
      cutTo(place, low ? 16 : 18, inside),
      fill,
    ),
  ];
}

function block(at: Class, told: Told, look: Look, story: boolean): Shape[] {
  const { x, y, width, height, colour } = at;
  const paper = look === "window";
  const step = story ? 6 : 5;
  const inner = {
    x: x + step,
    y: y + step,
    width: width - 2 * step,
    height: height - 2 * step,
  };
  const [stripe, pale] = BRIGHT[colour];
  return [
    ...(paper
      ? [
          box(x, y, width, height, stripe, 12),
          box(x + 10, y, width - 10, height, pale, 8),
        ]
      : [
          ...stepped(at, step, BARK),
          box(inner.x, inner.y, inner.width, inner.height, DEEP[colour]),
        ]),
    ...(story ? storyClass : wideClass)(at, told, paper),
  ];
}

/** The wooden frame of the calendar of the brand, with its grain. */
function wood({ x, y, width, height }: Area, step: number): Shape[] {
  const across = Math.round(width / step);
  const down = Math.round(height / step);
  const at = (i: number, j: number, w: number, h: number, fill: string) =>
    box(x + i * step, y + j * step, w * step, h * step, fill);
  const layers = (inset: number, fill: string) =>
    [3, 2, 1, 0]
      .filter((corner) => corner !== 2 || inset > 0)
      .map((corner) => {
        const side = Math.max(inset, corner);
        const edge = inset + 3 - corner;
        return at(side, edge, across - 2 * side, down - 2 * edge, fill);
      });
  // The same picture every time: the grain comes from a fixed seed.
  let seed = 7;
  const next = (below: number) => {
    seed = (seed * 16807) % 2147483647;
    return seed % below;
  };
  const grain = Array.from({ length: Math.floor((across * down) / 38) }, () => {
    const long = 4 + next(12);
    const paint = ["#df791d", "#a84f16", "#df791d", "#f09a35"][next(4)];
    return at(2 + next(across - long - 4), 3 + next(down - 6), long, 1, paint);
  });
  return [...layers(0, BARK), ...layers(1, "#c4611b"), ...grain];
}

const ring = (x: number, y: number, step: number): Shape[] =>
  (
    [
      [1, 0, 6, 1, BARK],
      [0, 1, 8, 13, BARK],
      [1, 1, 6, 12, "#ffb418"],
      [1, 1, 2, 10, "#ffe08a"],
      [5, 3, 2, 10, "#c98208"],
      [3, 4, 2, 10, BARK],
      [-1, 11, 10, 4, BARK],
      [1, 10, 2, 3, "#ffb418"],
    ] as const
  ).map(([i, j, w, h, fill]) =>
    box(x + i * step, y + j * step, w * step, h * step, fill),
  );

const SPROUT = [
  "..kkkk....kkkk.",
  ".kLLLLk..kLLLLk",
  ".kLLggLkkLLggLk",
  ".kgLggLkkLgggk.",
  "..kggglkklgggk.",
  "...kkklkklkkk..",
  "......klgk.....",
  "......klgk.....",
  "......klgk.....",
];
const SPROUT_PAINTS: Readonly<Record<string, string>> = {
  k: BARK,
  L: "#d6ef34",
  g: "#98b718",
  l: "#547315",
};
const sprout = (x: number, y: number, step: number): Shape[] =>
  SPROUT.flatMap((row, j) =>
    [...row].flatMap((paint, i) =>
      paint === "."
        ? []
        : [box(x + i * step, y + j * step, step, step, SPROUT_PAINTS[paint])],
    ),
  );

/** What is around the week, and the table for it. */
interface Frame {
  readonly before: readonly Shape[];
  readonly table: Table;
  readonly after: readonly Shape[];
}

const CENTER = { align: "center" } as const;
const BOLD = { weight: 700 } as const;

function calendarFrame(story: boolean, term: string, count: string): Frame {
  const title = `Minha semana ${term}`;
  const colours = { fill: "#5b2a14", line: "#e2cfa0" };
  if (story) {
    const area = { x: 32, y: 300, width: 1016, height: 1328 };
    return {
      before: [
        ...sprout(850, 230, 8),
        ...wood(area, 8),
        ...ring(190, 244, 8),
        ...ring(600, 244, 8),
        ...stepped({ x: 80, y: 372, width: 920, height: 108 }, 8, BARK),
        text(540, 451, 84, title, CREAM, { ...CENTER, pixel: true }),
        box(72, 496, 936, 1010, BARK),
        box(80, 504, 920, 994, PAPER),
      ],
      table: {
        area: { x: 84, y: 508, width: 908, height: 972 },
        left: 72,
        top: 56,
        days: 32,
        hours: 28,
        story,
        ...colours,
      },
      after: [
        ...stepped({ x: 300, y: 1522, width: 480, height: 72 }, 8, BARK),
        text(540, 1573, 44, SITE, PAPER, { ...CENTER, ...BOLD }),
      ],
    };
  }
  return {
    before: [
      ...sprout(1360, 6, 6),
      ...wood({ x: 40, y: 60, width: 1520, height: 912 }, 6),
      ...ring(300, 18, 6),
      ...ring(1200, 18, 6),
      ...stepped({ x: 380, y: 82, width: 780, height: 66 }, 6, BARK),
      text(770, 134, 58, title, CREAM, { ...CENTER, pixel: true }),
      box(64, 162, 1472, 736, BARK),
      box(70, 168, 1460, 724, PAPER),
    ],
    table: {
      area: { x: 74, y: 168, width: 1448, height: 712 },
      left: 66,
      top: 46,
      days: 25,
      hours: 21,
      story,
      ...colours,
    },
    after: [
      ...stepped({ x: 64, y: 906, width: 300, height: 48 }, 6, BARK),
      text(214, 939, 25, count, PAPER, CENTER),
      ...stepped({ x: 1236, y: 906, width: 300, height: 48 }, 6, BARK),
      text(1386, 940, 31, SITE, PAPER, { ...CENTER, ...BOLD }),
    ],
  };
}

function windowFrame(story: boolean, term: string, count: string): Frame {
  const colours = { fill: MUTED, line: "#e6dbe0" };
  if (story) {
    return {
      before: [
        box(40, 262, 1000, 1330, WINE, 44),
        box(40, 262, 1000, 1220, WHITE, 44),
        box(40, 1400, 1000, 84, WHITE),
        image("brand", 72, 180, 190, 190),
        text(286, 340, 58, "Minha semana", INK, BOLD),
        text(286, 386, 32, `${term} · ${count}`, MUTED),
      ],
      table: {
        area: { x: 60, y: 410, width: 956, height: 1046 },
        left: 74,
        top: 56,
        days: 32,
        hours: 28,
        story,
        ...colours,
      },
      after: [text(540, 1553, 46, SITE, WHITE, { ...CENTER, ...BOLD })],
    };
  }
  return {
    before: [
      box(56, 44, 1488, 912, WINE, 40),
      box(166, 44, 1378, 912, WHITE, 40),
      box(166, 44, 60, 912, WHITE),
      image("brand", 66, 62, 90, 90),
      text(124, 920, 34, SITE, WHITE, { ...BOLD, turned: true }),
      text(196, 114, 44, "Minha semana", INK, BOLD),
      box(1290, 74, 224, 54, "#fae5ef", 27),
      text(1402, 110, 28, term, "#ab2b69", { ...CENTER, ...BOLD }),
      text(1266, 110, 25, count, MUTED, { align: "right" }),
    ],
    table: {
      area: { x: 180, y: 140, width: 1340, height: 790 },
      left: 66,
      top: 50,
      days: 25,
      hours: 21,
      story,
      ...colours,
    },
    after: [],
  };
}

/** The week as a picture to send around: what to paint, from the back to the front (ADR 0057). */
export function weekPicture(request: Request): WeekPicture {
  const { picks, names, term, look, icon } = request;
  const story = request.shape === "story";
  const [width, height] = story ? [1080, 1920] : [1600, 1000];
  const whole = picks.map(({ course }) => names.get(course) ?? course);
  const short = shortNames(whole);
  const narrow = narrowNames(short);
  const told = new Map(
    picks.map((section, i): [Section, Told] => [
      section,
      {
        names: [whole[i], short[i], narrow.get(short[i]) ?? short[i]],
        icon: icon(section.course, whole[i]),
      },
    ]),
  );
  const count = plural(picks.length, "disciplina", "disciplinas");
  const frame = (look === "calendar" ? calendarFrame : windowFrame)(
    story,
    term,
    count,
  );
  const week = table(picks, frame.table);
  return {
    width,
    height,
    classes: week.classes,
    shapes: [
      image("scene", 0, 0, width, height),
      ...frame.before,
      ...week.shapes,
      ...week.classes.flatMap((at) =>
        block(at, told.get(at.section)!, look, story),
      ),
      ...frame.after,
    ],
  };
}
