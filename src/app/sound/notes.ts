import type { Section } from "../../engine/section";
import { daySpans } from "../result/geometry";

/** What plays it: a soft tone, a bright string, a bass, or one of the three parts of the beat. */
export type Voice = "soft" | "string" | "bass" | "kick" | "clap" | "hat";

export interface Note {
  /** In hertz. */
  readonly pitch: number;
  /** In seconds, from the moment the notes are played. */
  readonly at: number;
  readonly length: number;
  /** "soft" when it is not said. */
  readonly voice?: Voice;
  /** How loud it is beside the others, from 0 to 1; 1 when it is not said. */
  readonly loud?: number;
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

/** From C4, in semitones. */
const semitones = (n: number) => 261.63 * 2 ** (n / 12);

/**
 * A groove: two strings climb to its own note, over one hit of the drum. The more of its points
 * were won, the higher; the bigger its weight, the longer.
 */
export function grooveNotes({
  points,
  max,
}: {
  readonly points: number;
  readonly max: number;
}): Note[] {
  const step = (max > 0 ? points / max : 0) * (SCALE.length - 1);
  const length = 0.18 + 0.6 * Math.min(1, max / 40);
  return [
    { pitch: pitchAt(step), at: 0.12, length, voice: "string" },
    { pitch: pitchAt(step - 2), at: 0.06, length: 0.12, voice: "string" },
    { pitch: pitchAt(step - 4), at: 0, length: 0.12, voice: "string" },
    { pitch: 55, at: 0, length: 0.12, voice: "kick" },
  ];
}

/** The record pulled by hand: a short brush, brighter the faster it goes. */
export function scratchNote(degrees: number): Note {
  const speed = Math.min(1, Math.abs(degrees) / 30);
  return {
    pitch: 900 + 2600 * speed,
    at: 0,
    length: 0.05,
    voice: "hat",
    loud: 0.4 + 0.6 * speed,
  };
}

/** How long each day lasts when the week is played, in seconds: two beats, at 125 a minute. */
export const DAY_LENGTH = 0.96;
/** How long the last chord is held after Saturday, in seconds. */
export const TAIL = 0.9;
/** Each day has eight places where a note may start. */
const PLACES = 8;
const PLACE = DAY_LENGTH / PLACES;
const MORNING = 8 * 60;
const NIGHT = 22 * 60 + 30;
/** The chord of each day, Monday to Saturday: C, G, Am, F, G and home to C. */
const CHORDS = [
  [0, 4, 7],
  [-5, -1, 2],
  [-3, 0, 4],
  [-7, -3, 0],
  [-5, -1, 2],
  [0, 4, 7],
] as const;

/**
 * A day of the week as a bar of music. Each class climbs the chord of the day from the hour it
 * starts, and the later it is the higher; the drum and the bass go under them. A free day is the
 * party: no melody, the whole chord off the beat. Saturday closes with the chord held.
 */
export function dayNotes(picks: readonly Section[], day: number): Note[] {
  const place = (minutes: number) =>
    Math.max(0, Math.min(1, (minutes - MORNING) / (NIGHT - MORNING)));
  const spans = daySpans(picks, day);
  const at = (step: number) => step * PLACE;
  const hats = [2, 6].map((step): Note => ({
    pitch: 7000,
    at: at(step),
    length: 0.05,
    voice: "hat",
    loud: 0.35,
  }));
  const chord = CHORDS[day] ?? CHORDS[0];
  const melody = spans.flatMap(({ starts, ends }) => {
    const first = Math.min(PLACES - 2, Math.round(place(starts) * PLACES));
    const last = Math.max(first + 2, Math.round(place(ends) * PLACES));
    const lift = 12 * Math.floor(place(starts) * 2.99);
    return Array.from(
      { length: Math.min(last, PLACES) - first },
      (_, i): Note => ({
        pitch: semitones(chord[i % 3] + 12 * Math.floor(i / 3) + lift),
        at: at(first + i),
        length: 0.2,
        voice: "string",
        loud: i === 0 ? 1 : 0.7,
      }),
    );
  });
  const bass = [0, 3, 6].map((step): Note => ({
    pitch: semitones(chord[0] - 24),
    at: at(step),
    length: 0.16,
    voice: "bass",
  }));
  /** The whole chord at once, an octave up. */
  const strum = (step: number, length: number): Note[] =>
    chord.map((tone) => ({
      pitch: semitones(tone + 12),
      at: at(step),
      length,
      voice: "string",
      loud: 0.45,
    }));
  const free =
    spans.length === 0 ? [1, 3, 5].flatMap((s) => strum(s, 0.1)) : [];
  const end = day === CHORDS.length - 1 ? strum(7, TAIL) : [];
  return [
    ...melody,
    ...free,
    ...end,
    ...bass,
    { pitch: 55, at: 0, length: 0.14, voice: "kick" },
    { pitch: 1800, at: at(4), length: 0.09, voice: "clap", loud: 0.6 },
    ...hats,
  ];
}
