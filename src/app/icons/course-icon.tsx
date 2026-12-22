import { createContext, useContext } from "react";
import { ATLAS, type Drawing, PAINTS, TILES } from "./atlas";
import { subjectOf } from "./subjects";

const SIZE = 16;
const EMPTY = ".";
const OUTLINE = "k";
/** Past this many pixels the drawing touches the edge of the tile, so it is made smaller. */
const ROOMY = 12;

const BY_CODE = new Map(
  ATLAS.flatMap((drawing) =>
    drawing.codes
      .split(" ")
      .filter(Boolean)
      .map((code) => [code, drawing] as const),
  ),
);

const BY_NAME = new Map(ATLAS.map((drawing) => [drawing.name, drawing]));

/** The names of the courses on offer: in some units only the name tells the area. */
export const CourseNames = createContext<ReadonlyMap<string, string>>(
  new Map(),
);

/** The drawing of the course itself, or the one of its area. */
export function drawingOf(code: string, name?: string): Drawing | undefined {
  return BY_CODE.get(code) ?? BY_NAME.get(subjectOf(code, name) ?? "");
}

interface Art {
  readonly paths: readonly (readonly [paint: string, path: string])[];
  readonly wide: boolean;
}

/** Centres the pixels on the tile, draws the outline around them and joins each run of a paint. */
export function artOf(pixels: string): Art {
  const rows = pixels.trim().split("\n");
  const width = Math.max(...rows.map((row) => row.length));
  const left = Math.floor((SIZE - width) / 2);
  const top = Math.floor((SIZE - rows.length) / 2);
  const grid = Array.from({ length: SIZE }, () =>
    new Array<string>(SIZE).fill(EMPTY),
  );
  rows.forEach((row, y) =>
    [...row].forEach((paint, x) => {
      if (paint !== EMPTY) grid[y + top][x + left] = paint;
    }),
  );
  const drawn = (x: number, y: number) => (grid[y]?.[x] ?? EMPTY) !== EMPTY;
  const paths = new Map<string, string>();
  for (let y = 0; y < SIZE; y++) {
    const row = grid[y].map((paint, x) => {
      if (paint !== EMPTY) return paint;
      const beside =
        drawn(x - 1, y) ||
        drawn(x + 1, y) ||
        drawn(x, y - 1) ||
        drawn(x, y + 1);
      return beside ? OUTLINE : EMPTY;
    });
    for (let x = 0; x < SIZE;) {
      let end = x + 1;
      while (row[end] === row[x]) end++;
      if (row[x] !== EMPTY) {
        const run = `M${x} ${y}h${end - x}v1H${x}Z`;
        paths.set(row[x], (paths.get(row[x]) ?? "") + run);
      }
      x = end;
    }
  }
  return { paths: [...paths], wide: width > ROOMY || rows.length > ROOMY };
}

const drawnArt = new Map<Drawing, Art>();
function artFor(drawing: Drawing): Art {
  const art = drawnArt.get(drawing) ?? artOf(drawing.pixels);
  drawnArt.set(drawing, art);
  return art;
}

/**
 * The pixel-art icon of a course, on a tile in the colour the course has on the screen or, with
 * none, in the colour of its area. It is decoration beside the name. In the dark theme the
 * course colours are pale, so they are darkened for the light pixels to stand out.
 */
export function CourseIcon({
  code,
  color,
  className = "size-6",
}: {
  code: string;
  color?: string;
  className?: string;
}) {
  const drawing = drawingOf(code, useContext(CourseNames).get(code));
  if (!drawing) return null;
  const { paths, wide } = artFor(drawing);
  return (
    <svg
      aria-hidden
      data-icon={drawing.name}
      viewBox="0 0 16 16"
      shapeRendering="crispEdges"
      className={`shrink-0 rounded-[22%] ${color ? "bg-[light-dark(var(--tile),color-mix(in_srgb,var(--tile)_50%,#1d1117))]" : "bg-(--tile)"} ${className}`}
      style={{ ["--tile" as string]: color ?? TILES[drawing.tile] }}
    >
      <g transform={wide ? "translate(1 1) scale(.875)" : undefined}>
        {paths.map(([paint, d]) => (
          <path key={paint} fill={PAINTS[paint]} d={d} />
        ))}
      </g>
    </svg>
  );
}
