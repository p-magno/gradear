import type { Section } from "../../engine/section";
import { minutesOf } from "../result/geometry";
import {
  type Area,
  BANDS,
  type Band,
  INSTRUMENTS,
  type InstrumentName,
  type PercussionName,
  areaOf,
} from "./bands";

/**
 * The rule that turns a schedule into music (ADR 0060). A schedule with no rule written beside it
 * is of rule 1, so this file may not change what a schedule plays: another music is another rule,
 * and the address and the kept weeks then say which one is theirs.
 */
export const RULE = 1;

/** In seconds, the same for every area. */
export const DAY_LENGTH = 2;
/** What closes every music after Saturday: the notes that only this schedule has. */
export const SIGNATURE_LENGTH = 3;
export const DAYS = 6;

export type MusicNote = {
  /** In seconds, from the start of Monday. */
  readonly at: number;
  readonly loud: number;
} & (
  | {
      readonly plays: InstrumentName;
      /** In semitones from C4. */
      readonly pitch: number;
      /** In seconds. */
      readonly length: number;
    }
  | { readonly plays: PercussionName; readonly pitch: null }
);

export interface WeekMusic {
  readonly area: Area;
  readonly notes: readonly MusicNote[];
}

/** Whole numbers that depend only on the text, always in the same order. */
function dice(text: string): (sides: number) => number {
  let state = 2166136261;
  for (let i = 0; i < text.length; i++)
    state = Math.imul(state ^ text.charCodeAt(i), 16777619);
  state = Math.imul(state ^ (state >>> 15), 2246822507);
  state = Math.imul(state ^ (state >>> 13), 3266489909) >>> 0;
  return (sides) => {
    state = (Math.imul(state ^ (state >>> 15), 1597334677) + 0x9e3779b9) >>> 0;
    return (state >>> 7) % sides;
  };
}

const PLACES = 8;
const HIGHEST = 9;

interface Tone {
  /** One of the eight places of the melody. */
  readonly place: number;
  /** One of ten notes: the five of the band, in two octaves. */
  readonly step: number;
}

/**
 * The melody of a course: five notes, the same in every schedule, section and area, so that the
 * ear learns it. The first note is always at the first place.
 */
export function melodyOf(course: string): readonly Tone[] {
  const roll = dice(`melody:${course}`);
  const places = [1, 2, 3, 4, 5, 6, 7];
  while (places.length > 4) places.splice(roll(places.length), 1);
  let step = 1 + roll(7);
  return [0, ...places].map((place) => {
    const tone = { place, step };
    const move = [-3, -2, -1, 1, 2, 3][roll(6)];
    const next = step + move;
    step = next < 0 || next > HIGHEST ? step - move : next;
    return tone;
  });
}

/** The first class of each course in each day, in minutes from midnight. */
function startsOn(picks: readonly Section[], day: number) {
  return picks
    .flatMap((section) => {
      const starts = section.meetings
        .filter((meeting) => meeting.day === day)
        .map((meeting) => minutesOf(meeting.starts));
      return starts.length > 0
        ? [{ section, starts: Math.min(...starts) }]
        : [];
    })
    .sort(
      (a, b) =>
        a.starts - b.starts || (a.section.course < b.section.course ? -1 : 1),
    );
}

/** The area with most hours of class in the week; between equals, the first by its code. */
export function areaOfWeek(picks: readonly Section[]): Area {
  const time = new Map<Area, number>();
  for (const { course, meetings } of picks) {
    const area = areaOf(course);
    if (!area) continue;
    const minutes = meetings.reduce(
      (sum, { starts, ends }) => sum + minutesOf(ends) - minutesOf(starts),
      // A course without a time still has an area.
      1,
    );
    time.set(area, (time.get(area) ?? 0) + minutes);
  }
  const [first] = [...time].sort(([a, x], [b, y]) => y - x || (a < b ? -1 : 1));
  return first?.[0] ?? "humanities";
}

/** Morning, 8:00, and the start of the last class of the night. */
const FIRST_CLASS = 8 * 60;
const LAST_CLASS = 21 * 60 + 40;

/** When a step comes, in seconds from the start of the day; halves fall between two steps. */
function timeOf({ steps, swing }: Band, step: number): number {
  const size = DAY_LENGTH / steps;
  const late = swing && step % 2 === 1 ? size / 3 : 0;
  return step * size + late;
}

const toneOf = ({ scale, root }: Band, step: number) =>
  root + scale[step % 5] + 12 * Math.floor(step / 5);

/** The melodies of one day, each from the hour its class starts. */
function melodies(band: Band, picks: readonly Section[], day: number) {
  const { lead } = band;
  const span = PLACES * lead.pace;
  const notes: MusicNote[] = [];
  let busyUntil = -1;
  let above = false;
  for (const { section, starts } of startsOn(picks, day)) {
    const late = (starts - FIRST_CLASS) / (LAST_CLASS - FIRST_CLASS);
    const first = Math.round(
      Math.max(0, Math.min(1, late)) * (band.steps - span),
    );
    // While one melody is still in the air, the next one is softer, and in another octave if it can.
    above = first < busyUntil && !above;
    busyUntil = first + span;
    const octave = lead.octave + (above ? lead.answer : 0);
    const force = above ? 0.7 : 1;
    const melody = melodyOf(section.course);
    const at = (place: number) => timeOf(band, first + place * lead.pace);
    const sing = (
      step: number,
      when: number,
      length: number,
      loud: number,
      shift = 0,
    ) =>
      notes.push({
        plays: lead.plays,
        pitch:
          toneOf(band, Math.max(0, Math.min(HIGHEST, step))) + octave + shift,
        at: Math.max(0, when),
        length,
        loud: loud * force,
      });
    melody.forEach(({ place, step }, n) => {
      const when = at(place);
      const next = melody[n + 1];
      const free = next ? at(next.place) - when : lead.length;
      const length = lead.rings ? lead.length : Math.min(lead.length, free);
      const loud = n === 0 ? 1 : 0.82;
      sing(step, when, length, loud);
      if (lead.double) sing(step, when, length, loud * 0.5, lead.double);
    });
    // The section: one ornament, on one of the notes, and how the melody ends.
    const roll = dice(`section:${section.course}-${section.id}`);
    const ornament = roll(5);
    const { place, step } = melody[roll(5)];
    const ending = roll(3);
    const half = (DAY_LENGTH / band.steps) * lead.pace * 0.5;
    const short = half * 0.9;
    if (ornament === 0) sing(step + 1, at(place) - half, short, 0.5);
    if (ornament === 1) sing(step, at(place), short * 2, 0.4, 12);
    if (ornament === 2) sing(step, at(place) + half, short, 0.6);
    if (ornament === 3) sing(step - 2, at(place), short * 2, 0.5);
    if (ornament === 4) sing(step - 1, at(place) - half, short, 0.5);
    const last = melody[4];
    if (ending > 0)
      sing(
        last.step,
        at(last.place) + half * 2,
        0.3,
        0.45,
        ending === 1 ? 12 : -12,
      );
  }
  return notes;
}

/** What the band plays every day, whoever the classes are. */
function accompaniment(band: Band, day: number): MusicNote[] {
  const chord = band.chords[day];
  const parts = band.parts.flatMap(
    ({ plays, steps, tones, octave, length, loud }) =>
      steps.flatMap((step, n) =>
        tones[n % tones.length].map((tone): MusicNote => ({
          plays,
          pitch:
            band.root + chord[tone % 3] + 12 * Math.floor(tone / 3) + octave,
          at: timeOf(band, step),
          length,
          loud,
        })),
      ),
  );
  const beat = Object.entries(band.beat).flatMap(([plays, steps]) =>
    steps.map((step): MusicNote => ({
      plays: plays as PercussionName,
      pitch: null,
      at: timeOf(band, step),
      loud: 1,
    })),
  );
  return [...parts, ...beat];
}

/** The whole chord of the day in the voice of the melodies. */
const strum = (
  { root, chords, lead }: Band,
  day: number,
  at: number,
  length: number,
  loud: number,
) =>
  chords[day].map((tone): MusicNote => ({
    plays: lead.plays,
    pitch: root + tone + lead.octave,
    at,
    length,
    loud,
  }));

function dayNotes(band: Band, picks: readonly Section[], day: number) {
  const sung = melodies(band, picks, day);
  // A free day is the party: no melody, the whole chord off the beat.
  const party =
    sung.length > 0
      ? []
      : [0.25, 0.75, 1.25].flatMap((at) => strum(band, day, at, 0.3, 0.45));
  return [...sung, ...party, ...accompaniment(band, day)];
}

/** Eight notes drawn from the courses and the sections together, over the chord of Monday. */
function signature(band: Band, picks: readonly Section[]): MusicNote[] {
  // Not localeCompare: the order, and so the music, must be the same in every language.
  const names = picks
    .map(({ course, id }) => `${course}-${id}`)
    .sort((a, b) => (a < b ? -1 : 1));
  const roll = dice(`schedule:${names.join("|")}`);
  const notes = Array.from({ length: 8 }, (_, n): MusicNote => ({
    plays: band.lead.plays,
    pitch: toneOf(band, roll(10)) + band.lead.octave,
    at: 0.25 * n,
    length: n === 7 ? 0.9 : Math.max(0.22, Math.min(band.lead.length, 0.6)),
    loud: 0.9,
  }));
  const under = band.parts.map(({ plays, octave, loud }): MusicNote => ({
    plays,
    pitch: band.root + octave,
    at: 0,
    length: 2,
    loud,
  }));
  return [...strum(band, 0, 0, 2, 0.4), ...under, ...notes];
}

/** The same note in the nearest octave that the instrument reaches without losing its voice. */
function within(note: MusicNote): MusicNote {
  if (note.pitch === null) return note;
  const { pitches } = INSTRUMENTS[note.plays];
  let pitch = note.pitch;
  while (pitch < Math.min(...pitches) - 9) pitch += 12;
  while (pitch > Math.max(...pitches) + 12) pitch -= 12;
  return { ...note, pitch };
}

/** The same schedule always gives the same notes, on any device and in any order of the courses. */
export function weekMusic(picks: readonly Section[]): WeekMusic {
  const area = areaOfWeek(picks);
  const band: Band = BANDS[area];
  const moved = (notes: readonly MusicNote[], by: number) =>
    notes.map((note) => ({ ...note, at: note.at + by }));
  const days = Array.from({ length: DAYS }, (_, day) =>
    moved(dayNotes(band, picks, day), day * DAY_LENGTH),
  );
  return {
    area,
    notes: [...days.flat(), ...moved(signature(band, picks), DAYS * DAY_LENGTH)]
      .map(within)
      .sort((a, b) => a.at - b.at),
  };
}
