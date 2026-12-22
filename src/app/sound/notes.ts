import type { Section } from "../../engine/section";
import { daySpans } from "../result/geometry";

export interface Note {
  /** In hertz. */
  readonly pitch: number;
  /** In seconds, from the moment the notes are played. */
  readonly at: number;
  readonly length: number;
}

/** Five notes that sound well in any order, two octaves of them, from C4. */
const SCALE = [0, 2, 4, 7, 9, 12, 14, 16, 19, 21, 24];

export function pitchAt(step: number): number {
  const at = Math.max(0, Math.min(SCALE.length - 1, Math.round(step)));
  return 261.63 * 2 ** (SCALE[at] / 12);
}

/** The sounds of the site: short, and never the only sign of what happened. */
export const SOUNDS = {
  click: [{ pitch: pitchAt(7), at: 0, length: 0.04 }],
  keep: [
    { pitch: pitchAt(5), at: 0, length: 0.12 },
    { pitch: pitchAt(7), at: 0.08, length: 0.18 },
  ],
  pass: [
    { pitch: pitchAt(3), at: 0, length: 0.1 },
    { pitch: pitchAt(1), at: 0.07, length: 0.14 },
  ],
  found: [
    { pitch: pitchAt(3), at: 0, length: 0.18 },
    { pitch: pitchAt(5), at: 0.11, length: 0.18 },
    { pitch: pitchAt(7), at: 0.22, length: 0.18 },
    { pitch: pitchAt(10), at: 0.33, length: 0.5 },
  ],
} as const satisfies Record<string, readonly Note[]>;
export type SoundName = keyof typeof SOUNDS;

/** A groove: the more of its points were won, the higher; the bigger its weight, the longer. */
export function grooveNote({
  points,
  max,
}: {
  readonly points: number;
  readonly max: number;
}): Note {
  const won = max > 0 ? points / max : 0;
  return {
    pitch: pitchAt(won * (SCALE.length - 1)),
    at: 0,
    length: 0.18 + 0.6 * Math.min(1, max / 40),
  };
}

/** How long each day lasts when the week is played, in seconds. */
export const DAY_LENGTH = 0.9;
const MORNING = 8 * 60;
const NIGHT = 22 * 60 + 30;

/** The classes of a day: the later they start the higher, the longer they last the longer. */
export function dayNotes(picks: readonly Section[], day: number): Note[] {
  const place = (minutes: number) => (minutes - MORNING) / (NIGHT - MORNING);
  return daySpans(picks, day).map(({ starts, ends }) => ({
    pitch: pitchAt(place(starts) * (SCALE.length - 1)),
    at: Math.max(0, place(starts)) * DAY_LENGTH * 0.8,
    length: Math.max(0.12, (place(ends) - place(starts)) * DAY_LENGTH),
  }));
}
