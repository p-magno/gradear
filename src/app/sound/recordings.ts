import {
  BANDS,
  INSTRUMENTS,
  type InstrumentName,
  PERCUSSION,
  type PercussionName,
} from "./bands";
import type { MusicNote, WeekMusic } from "./week-music";

const isInstrument = (
  plays: InstrumentName | PercussionName,
): plays is InstrumentName => Object.hasOwn(INSTRUMENTS, plays);

/** The recording that has to be stretched the least, and how much faster it runs. */
export function recordingOf({
  plays,
  pitch,
}: Pick<MusicNote, "plays" | "pitch">): { file: string; rate: number } {
  if (!isInstrument(plays) || pitch === null) return { file: plays, rate: 1 };
  const { pitches } = INSTRUMENTS[plays];
  const gaps = pitches.map((own) => Math.abs(own - pitch));
  const nearest = gaps.indexOf(Math.min(...gaps));
  return {
    file: `${plays}_${nearest + 1}`,
    rate: 2 ** ((pitch - pitches[nearest]) / 12),
  };
}

/** Only what this music plays is downloaded. */
export function recordingsOf({ notes }: Pick<WeekMusic, "notes">): string[] {
  return [...new Set(notes.map((note) => recordingOf(note).file))].sort();
}

export const addressOf = (file: string) => `/sounds/${file}.mp3`;

/** Each recording is downloaded and decoded once while the page is open. */
const decoded = new Map<string, Promise<AudioBuffer>>();

async function download(context: BaseAudioContext, file: string) {
  const response = await fetch(addressOf(file));
  if (!response.ok) throw new Error(`HTTP ${response.status} for ${file}`);
  return context.decodeAudioData(await response.arrayBuffer());
}

export type Recordings = ReadonlyMap<string, AudioBuffer>;

/** Fails when any of them cannot be had: half a band is not the music of the schedule. */
export async function loadRecordings(
  context: BaseAudioContext,
  files: readonly string[],
): Promise<Recordings> {
  return new Map(
    await Promise.all(
      files.map(async (file) => {
        const buffer = decoded.get(file) ?? download(context, file);
        decoded.set(file, buffer);
        try {
          return [file, await buffer] as const;
        } catch (error) {
          // The next try asks for it again.
          decoded.delete(file);
          throw error;
        }
      }),
    ),
  );
}

/** How long a sound takes to die in the room, in seconds. */
const ECHO = 1.4;

/** A room made of noise that fades: every note leaves a little of it behind. */
function roomOf(context: BaseAudioContext): ConvolverNode {
  const size = Math.round(context.sampleRate * ECHO);
  const echo = context.createBuffer(2, size, context.sampleRate);
  for (const side of [0, 1]) {
    const data = echo.getChannelData(side);
    let soft = 0;
    for (let i = 0; i < size; i++) {
      soft = soft * 0.6 + (Math.random() * 2 - 1) * 0.4;
      data[i] = soft * Math.exp((-5 * i) / size);
    }
  }
  const room = context.createConvolver();
  room.buffer = echo;
  return room;
}

/** Puts the music on its way to `out`, from the second `from` of it, heard from `now` on. */
export function playRecordings(
  context: BaseAudioContext,
  out: AudioNode,
  { area, notes }: WeekMusic,
  recordings: Recordings,
  from: number,
  now: number,
): AudioScheduledSourceNode[] {
  const { gain, room } = BANDS[area];
  const band = context.createGain();
  band.gain.value = gain;
  // Many classes at once would go over the top of the speaker: the peaks are held.
  const limit = context.createDynamicsCompressor();
  limit.threshold.value = -9;
  limit.ratio.value = 12;
  limit.attack.value = 0.002;
  limit.release.value = 0.12;
  band.connect(limit);
  limit.connect(out);
  if (room > 0) {
    const send = context.createGain();
    send.gain.value = room;
    const echo = roomOf(context);
    band.connect(send);
    send.connect(echo);
    echo.connect(limit);
  }
  return notes
    .filter(({ at }) => at >= from)
    .map((note) => {
      const { file, rate } = recordingOf(note);
      const starts = now + note.at - from;
      const source = context.createBufferSource();
      source.buffer = recordings.get(file) ?? null;
      source.playbackRate.value = rate;
      const shape = context.createGain();
      source.connect(shape);
      shape.connect(band);
      source.start(starts);
      if (note.pitch === null) {
        shape.gain.value = PERCUSSION[note.plays] * note.loud;
      } else {
        const { level, release } = INSTRUMENTS[note.plays];
        const ends = starts + note.length;
        shape.gain.setValueAtTime(level * note.loud, starts);
        shape.gain.setValueAtTime(level * note.loud, ends);
        // It fades, as a sudden end is heard as a crack.
        shape.gain.exponentialRampToValueAtTime(0.001, ends + release);
        source.stop(ends + release);
      }
      return source;
    });
}
