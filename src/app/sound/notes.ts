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
