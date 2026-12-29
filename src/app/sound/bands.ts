/** The recordings an instrument has: where each file sounds, in semitones from C4. */
export const INSTRUMENTS = {
  glock: { pitches: [19.09, 24.12, 31.12], level: 0.5, release: 0.4 },
  xylo: { pitches: [19.12, 24.15], level: 0.5, release: 0.1 },
  marimba: { pitches: [5, 12.03, 28.97], level: 0.9, release: 0.2 },
  tuba: { pitches: [-26, -13.97], level: 0.9, release: 0.08 },
  harp: { pitches: [-15.09, 1.88, 11.88, 25.91], level: 0.8, release: 0.5 },
  ocarina: { pitches: [14, 21.12], level: 0.5, release: 0.07 },
  balafon: { pitches: [5.15, 11.97], level: 0.6, release: 0.1 },
  piano: { pitches: [-8.91, 3.03, 15], level: 0.8, release: 0.5 },
  cello: { pitches: [-2.97, 7.15], level: 0.45, release: 0.35 },
  recorder: { pitches: [14, 22.12, 30.09], level: 0.55, release: 0.05 },
  kalimba: { pitches: [6.03, 13.21], level: 0.7, release: 0.2 },
  organ: { pitches: [0.09, 8.94, 18], level: 0.45, release: 0.12 },
  pedal: { pitches: [-12.03], level: 0.6, release: 0.12 },
  strum: { pitches: [9, 20.97], level: 0.6, release: 0.15 },
  harmonica: { pitches: [4, 12, 24], level: 0.5, release: 0.06 },
  bass: { pitches: [-20.03, -14.8], level: 1, release: 0.12 },
  sax: { pitches: [-1.94, 0, 10, 22], level: 0.55, release: 0.07 },
  violin: { pitches: [1.85, 12.12, 25.88], level: 0.8, release: 0.1 },
  pizz: { pitches: [-20, -2.95], level: 0.8, release: 0.15 },
} as const satisfies Record<string, Instrument>;

interface Instrument {
  /** One file for each, named after the instrument: `harp_1`, `harp_2`... */
  readonly pitches: readonly number[];
  readonly level: number;
  /** How long it takes to fade once the note is over, in seconds. */
  readonly release: number;
}

/** What has no note: one file each, always played whole. The number is how loud it is. */
export const PERCUSSION = {
  hat: 0.25,
  click: 0.35,
  kick: 0.9,
  brake: 0.4,
  anvil: 0.3,
  agogo_1: 0.3,
  agogo_2: 0.3,
  conga: 0.6,
  shaker: 0.3,
  clap: 0.45,
  tambourine: 0.25,
  snare: 0.3,
  clave: 0.35,
  cabasa: 0.3,
  ride: 0.25,
  triangle: 0.25,
  wood: 0.4,
} as const;

export type InstrumentName = keyof typeof INSTRUMENTS;
export type PercussionName = keyof typeof PERCUSSION;

/** Three notes, in semitones from the root of the band. */
type Chord = readonly [number, number, number];

/** What an instrument repeats every day under the melodies. */
interface Part {
  readonly plays: InstrumentName;
  readonly steps: readonly number[];
  /**
   * What each step plays, taken in turns: places in the chord of the day, where 3 is the first
   * note again an octave up.
   */
  readonly tones: readonly (readonly number[])[];
  readonly octave: number;
  /** In seconds. */
  readonly length: number;
  readonly loud: number;
}

export interface Band {
  /** Shown on the screen, like `players`. */
  readonly name: string;
  readonly players: string;
  /** In semitones from C4. */
  readonly root: number;
  /** Five notes, none a semitone from another, so that any two melodies sound well together. */
  readonly scale: readonly [number, number, number, number, number];
  /** One for each day, Monday to Saturday. */
  readonly chords: readonly [Chord, Chord, Chord, Chord, Chord, Chord];
  /** How many steps the two seconds of a day have. */
  readonly steps: 16 | 12 | 10;
  /** Every other step comes late, as in jazz. */
  readonly swing?: boolean;
  readonly lead: {
    readonly plays: InstrumentName;
    readonly octave: number;
    /** How many steps there are between two places of a melody. */
    readonly pace: number;
    /** The longest a note is held, in seconds; the next one never cuts it when `rings`. */
    readonly length: number;
    readonly rings: boolean;
    /** Where a melody goes while another one is still in the air, in semitones. */
    readonly answer: 12 | -12 | 0;
    /** The same melody at the same time, this many semitones away. */
    readonly double?: number;
  };
  readonly parts: readonly Part[];
  readonly beat: Partial<Record<PercussionName, readonly number[]>>;
  /** How much of the room is heard, from 0 to 1. */
  readonly room: number;
  /** Brings every band to about the same loudness; measured, not guessed (ADR 0060). */
  readonly gain: number;
}

const I: Chord = [0, 4, 7];
const II: Chord = [2, 6, 9];
const ii: Chord = [2, 5, 9];
const iii: Chord = [4, 7, 11];
const IV: Chord = [-7, -3, 0];
const V: Chord = [-5, -1, 2];
const vi: Chord = [-3, 0, 4];
const bVII: Chord = [-2, 2, 5];
const i: Chord = [0, 3, 7];
const iv: Chord = [-7, -4, 0];
const v: Chord = [-5, -2, 2];
const bVI: Chord = [-4, 0, 3];
const bIII: Chord = [3, 7, 10];

const MAJOR = [0, 2, 4, 7, 9] as const;
const MINOR = [0, 3, 5, 7, 10] as const;
const every = (gap: number, steps: number, from = 0) =>
  Array.from(
    { length: Math.ceil((steps - from) / gap) },
    (_, n) => from + n * gap,
  );

/** One band for each area. All of them take two seconds for a day, so two can be played together. */
export const BANDS = {
  exact: {
    name: "Exatas e computação",
    players: "glockenspiel e xilofone, como um relógio",
    root: 2,
    scale: MAJOR,
    chords: [I, vi, IV, V, I, IV],
    steps: 16,
    lead: {
      plays: "glock",
      octave: 12,
      pace: 1,
      length: 0.45,
      rings: true,
      answer: 0,
    },
    parts: [
      {
        plays: "xylo",
        steps: every(1, 16),
        tones: [[3], [4], [5], [4], [6], [5], [4], [5]],
        octave: 0,
        length: 0.09,
        loud: 0.55,
      },
    ],
    beat: { hat: every(2, 16), click: [4, 12] },
    room: 0.05,
    gain: 0.7,
  },
  engineering: {
    name: "Engenharias",
    players: "marimba, tuba e ferro batido",
    root: -3,
    scale: MINOR,
    chords: [i, i, bVI, bVII, i, v],
    steps: 16,
    lead: {
      plays: "marimba",
      octave: 0,
      pace: 1,
      length: 0.2,
      rings: false,
      answer: 12,
      double: 12,
    },
    parts: [
      {
        plays: "tuba",
        steps: [0, 3, 6, 8, 11, 14],
        tones: [[0], [0], [2], [0], [0], [1]],
        octave: -24,
        length: 0.14,
        loud: 1,
      },
    ],
    beat: { kick: [0, 4, 8, 12], brake: [4, 12, 15], anvil: [6, 14] },
    room: 0,
    gain: 0.32,
  },
  health: {
    name: "Saúde",
    players: "só harpas, em ondas, sem bateria",
    root: 5,
    scale: MAJOR,
    chords: [I, iii, IV, I, vi, V],
    steps: 12,
    lead: {
      plays: "harp",
      octave: 0,
      pace: 1,
      length: 1.3,
      rings: true,
      answer: 12,
    },
    parts: [
      {
        plays: "harp",
        steps: every(2, 12),
        tones: [[0], [1], [2], [3], [2], [1]],
        octave: -12,
        length: 1.4,
        loud: 0.3,
      },
      {
        plays: "harp",
        steps: [0],
        tones: [[0]],
        octave: -24,
        length: 1.9,
        loud: 0.4,
      },
    ],
    beat: {},
    room: 0.4,
    gain: 0.54,
  },
  nature: {
    name: "Vida, terra e campo",
    players: "ocarina, balafom, agogô e conga",
    root: -5,
    scale: [0, 2, 4, 7, 10],
    chords: [I, bVII, I, IV, bVII, I],
    steps: 16,
    lead: {
      plays: "ocarina",
      octave: 12,
      pace: 1,
      length: 0.5,
      rings: false,
      answer: 0,
    },
    parts: [
      {
        plays: "balafon",
        steps: [0, 4, 7, 8, 12, 15],
        tones: [[3], [5], [4], [3], [5], [4]],
        octave: 0,
        length: 0.3,
        loud: 1,
      },
    ],
    beat: {
      agogo_1: [0, 2, 9],
      agogo_2: [5, 7, 12],
      conga: [2, 4, 7, 11, 12, 15],
      shaker: [2, 3, 6, 7, 10, 11, 14, 15],
    },
    room: 0.12,
    gain: 0.41,
  },
  humanities: {
    name: "Humanas",
    players: "piano grave e violoncelo, sem bateria",
    root: 0,
    scale: MINOR,
    chords: [i, iv, i, bVI, iv, v],
    steps: 12,
    lead: {
      plays: "piano",
      octave: -12,
      pace: 1,
      length: 1.6,
      rings: true,
      answer: 12,
    },
    parts: [
      {
        plays: "cello",
        steps: [0],
        tones: [[0, 2]],
        octave: 0,
        length: 1.9,
        loud: 0.75,
      },
      {
        plays: "piano",
        steps: [0, 8],
        tones: [[0], [2]],
        octave: -12,
        length: 1.8,
        loud: 0.6,
      },
    ],
    beat: {},
    room: 0.25,
    gain: 0.31,
  },
  education: {
    name: "Educação e psicologia",
    players: "flauta doce, kalimba e palmas",
    root: 0,
    scale: MAJOR,
    chords: [I, IV, I, V, IV, V],
    steps: 16,
    lead: {
      plays: "recorder",
      octave: 12,
      pace: 1,
      length: 0.13,
      rings: false,
      answer: 0,
    },
    parts: [
      {
        plays: "kalimba",
        steps: every(2, 16),
        tones: [[0], [2], [1], [2]],
        octave: 0,
        length: 0.25,
        loud: 0.7,
      },
    ],
    beat: { clap: [4, 6, 7, 12], tambourine: [2, 10, 14] },
    room: 0.1,
    gain: 0.58,
  },
  society: {
    name: "Direito, gestão e política",
    players: "órgão de tubos e marcha de caixa",
    root: 2,
    scale: [0, 3, 5, 7, 9],
    chords: [i, IV, bVII, i, IV, i],
    steps: 16,
    lead: {
      plays: "organ",
      octave: 0,
      pace: 1,
      length: 0.8,
      rings: false,
      answer: -12,
    },
    parts: [
      {
        plays: "organ",
        steps: [0],
        tones: [[0, 1, 2]],
        octave: 0,
        length: 1.96,
        loud: 0.25,
      },
      {
        plays: "pedal",
        steps: [0],
        tones: [[0]],
        octave: -12,
        length: 1.96,
        loud: 0.5,
      },
    ],
    beat: { snare: [0, 6, 8, 12, 14, 15], kick: [0, 8] },
    room: 0.5,
    gain: 0.53,
  },
  letters: {
    name: "Letras, comunicação e informação",
    players: "gaita, cordas dedilhadas e clave de bossa",
    root: 4,
    scale: MAJOR,
    chords: [I, ii, V, I, vi, V],
    steps: 16,
    lead: {
      plays: "harmonica",
      octave: 0,
      pace: 1,
      length: 0.5,
      rings: false,
      answer: 12,
    },
    parts: [
      {
        plays: "strum",
        steps: [0, 3, 6, 10, 13],
        tones: [[1, 2, 3]],
        octave: 0,
        length: 0.16,
        loud: 0.3,
      },
      {
        plays: "bass",
        steps: [0, 6, 8, 14],
        tones: [[0], [2], [2], [0]],
        octave: -24,
        length: 0.3,
        loud: 0.45,
      },
    ],
    beat: { clave: [0, 3, 6, 10, 13], cabasa: [2, 6, 10, 14] },
    room: 0.1,
    gain: 0.57,
  },
  arts: {
    name: "Artes e música",
    players: "sax, contrabaixo andando e prato de jazz",
    root: -2,
    scale: MINOR,
    chords: [i, iv, i, bVII, bIII, i],
    steps: 16,
    swing: true,
    lead: {
      plays: "sax",
      octave: 0,
      pace: 1,
      length: 0.55,
      rings: false,
      answer: 12,
    },
    parts: [
      {
        plays: "bass",
        steps: [0, 4, 8, 12, 15],
        tones: [[0], [1], [2], [3], [2]],
        octave: -12,
        length: 0.42,
        loud: 0.5,
      },
    ],
    beat: { ride: [0, 4, 7, 8, 12, 15], click: [4, 12] },
    room: 0.18,
    gain: 0.42,
  },
  design: {
    name: "Arquitetura e design",
    players: "cordas beliscadas, triângulo e madeira, em cinco tempos",
    root: 3,
    scale: [0, 2, 4, 6, 9],
    chords: [I, II, vi, I, II, I],
    steps: 10,
    lead: {
      plays: "violin",
      octave: 12,
      pace: 0.5,
      length: 0.2,
      rings: false,
      answer: -12,
    },
    parts: [
      {
        plays: "pizz",
        steps: [0, 3, 6, 8],
        tones: [[0], [2], [1], [2]],
        octave: -12,
        length: 0.35,
        loud: 0.65,
      },
    ],
    beat: { triangle: [0], wood: [2, 5, 7] },
    room: 0.2,
    gain: 0.62,
  },
} as const satisfies Record<string, Band>;

export type Area = keyof typeof BANDS;

/** The units of each area, by the letters their codes start with. */
const UNITS: Readonly<Record<Area, string>> = {
  exact: "CIC EST ICE IFD IQD MAT",
  engineering: "ENC ENE ENM EPR FCTE FGA FTD",
  health: "CBH DSC ENF FAR FCE FCS FCTS FEF FMD NUT ODT",
  nature: "BOT CDS CEL CER CFS ECL EFL FAV FIT FUP GEA GEM ICB ICH IGD ZOO",
  humanities: "DAN ELA FIL HIS ICS SER SOL",
  education: "FED MTC PAD PCL PED PPB PST IPD TEF",
  society: "ADM CCA CET ECO FDD GPP IRI POL",
  letters: "COM DAP FAC FCI ILD JOR LET LIP TEL",
  arts: "CEN IDA MUS VIS",
  design: "DIN FAU PRO TAU TEC",
};
const AREA_OF = new Map(
  (Object.keys(UNITS) as Area[]).flatMap((area) =>
    UNITS[area].split(" ").map((unit) => [unit, area] as const),
  ),
);

const unitOf = (course: string) => course.split(/\d/, 1)[0];

/** Null for a unit that nobody placed yet. */
export function areaOf(course: string): Area | null {
  return AREA_OF.get(unitOf(course)) ?? null;
}

/** What the build warns about, as only there the whole offering is at hand. */
export function unitsWithoutBand(courses: readonly string[]): string[] {
  return [...new Set(courses.filter((code) => !areaOf(code)).map(unitOf))];
}
