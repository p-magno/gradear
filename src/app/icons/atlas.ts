import atlas from "./atlas.json";

/**
 * One drawing for each subject (prototype V18, issue #149): the codes it always stands for, its name, the
 * tile of its area and the pixels, a letter for each paint. The ones with no code are for the areas of
 * `subjects.ts`. The outline is added when drawn.
 */
export interface Drawing {
  readonly codes: readonly string[];
  readonly name: string;
  readonly tile: number;
  readonly pixels: readonly string[];
}

/** The tile of each area; the first seven are the course colours of the light theme. */
export const TILES = [
  "#3271ce",
  "#8551c6",
  "#bb6226",
  "#0a8977",
  "#3c8a35",
  "#97790c",
  "#4b6b8f",
  "#ab2b69",
  "#264493",
  "#1b6b47",
] as const;

/** The paints of the Gradear mark. */
export const PAINTS: Readonly<Record<string, string>> = {
  k: "#39160c",
  h: "#904317",
  o: "#df791d",
  y: "#ffb418",
  w: "#fffdf0",
  E: "#ffedbd",
  e: "#e2b371",
  r: "#ff7160",
  s: "#c13f33",
  t: "#47cead",
  d: "#117b74",
  L: "#d6ef34",
  g: "#98b718",
  l: "#547315",
};

export const ATLAS: readonly Drawing[] = atlas;
