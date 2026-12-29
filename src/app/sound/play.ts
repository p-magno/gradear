import {
  type Note,
  SOUNDS,
  type SoundName,
  type Voice,
  scratchNote,
} from "./notes";
import { loadRecordings, playRecordings, recordingsOf } from "./recordings";
import type { WeekMusic } from "./week-music";

/** The choice stays on the device, like the theme (ADR 0012). On until the student turns it off. */
const KEY = "gradear.sound";
const VOLUME = 0.07;

/** Only set when the storage refuses to save: the choice then lasts until the page reloads. */
let memory: boolean | null = null;
const SILENT = () => {};
let audio: AudioContext | null = null;
let last = -Infinity;
/** The record is brushed at most this often while it turns, in milliseconds. */
const BRUSH = 70;
let brushed = -Infinity;
const listeners = new Set<() => void>();

export function soundOn(): boolean {
  if (memory !== null) return memory;
  try {
    return localStorage.getItem(KEY) !== "off";
  } catch {
    return true;
  }
}

export function setSound(on: boolean) {
  try {
    localStorage.setItem(KEY, on ? "on" : "off");
    memory = null;
  } catch {
    memory = on;
  }
  // Silence at once, also for the notes already on their way.
  if (!on) {
    void audio?.close().catch(SILENT);
    audio = null;
  }
  listeners.forEach((listener) => listener());
}

export function subscribeSound(listener: () => void) {
  listeners.add(listener);
  window.addEventListener("storage", listener);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", listener);
  };
}

/** A short hiss, made once for each context: the clap, the hat and the scratch are cut from it. */
const hisses = new WeakMap<BaseAudioContext, AudioBuffer>();
function hissOf(context: BaseAudioContext): AudioBuffer {
  let hiss = hisses.get(context);
  if (!hiss) {
    hiss = context.createBuffer(1, context.sampleRate / 4, context.sampleRate);
    const data = hiss.getChannelData(0);
    for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
    hisses.set(context, hiss);
  }
  return hiss;
}

const SHAPES: { readonly [voice in Voice]?: OscillatorType } = {
  string: "sawtooth",
  kick: "sine",
};
const LEVELS: { readonly [voice in Voice]: number } = {
  soft: 1,
  string: 1.3,
  bass: 2,
  kick: 4,
  clap: 2,
  hat: 1.4,
};

/** One note on its way to `out`; it starts `now` seconds into the context, plus its own time. */
function sound(
  context: BaseAudioContext,
  out: AudioNode,
  { pitch, at, length, voice = "soft", loud = 1 }: Note,
  now: number,
): AudioScheduledSourceNode {
  const starts = now + at;
  const ends = starts + length + 0.05;
  const shape = context.createGain();
  // It rises and fades, as a sudden start or end is heard as a crack.
  shape.gain.setValueAtTime(0, starts);
  shape.gain.linearRampToValueAtTime(
    LEVELS[voice] * loud,
    starts + (voice === "soft" ? 0.012 : 0.004),
  );
  shape.gain.exponentialRampToValueAtTime(0.001, ends);
  shape.connect(out);
  let source: AudioScheduledSourceNode;
  if (voice === "clap" || voice === "hat") {
    const hiss = context.createBufferSource();
    hiss.buffer = hissOf(context);
    const band = context.createBiquadFilter();
    band.type = voice === "clap" ? "bandpass" : "highpass";
    band.frequency.value = pitch;
    hiss.connect(band).connect(shape);
    source = hiss;
  } else {
    const tone = context.createOscillator();
    tone.type = SHAPES[voice] ?? "triangle";
    tone.frequency.value = pitch;
    if (voice === "kick") {
      // The skin of a drum: it starts high and falls at once.
      tone.frequency.setValueAtTime(pitch * 3, starts);
      tone.frequency.exponentialRampToValueAtTime(pitch, starts + 0.07);
    }
    if (voice === "string") {
      const soften = context.createBiquadFilter();
      soften.type = "lowpass";
      soften.frequency.setValueAtTime(Math.min(9000, pitch * 7), starts);
      soften.frequency.exponentialRampToValueAtTime(pitch * 1.5, ends);
      tone.connect(soften).connect(shape);
    } else tone.connect(shape);
    source = tone;
  }
  source.start(starts);
  source.stop(ends + 0.01);
  return source;
}

/**
 * Plays the notes if the sound is on. It only follows something the student did (a click, a key, a
 * drag), never the opening of a page.
 */
export function playNotes(notes: readonly Note[]) {
  // In silent mode it would be heard with the music.
  if (overSilentMode || notes.length === 0) return;
  const context = openAudio();
  if (!context) return;
  const gain = context.createGain();
  gain.gain.value = VOLUME;
  gain.connect(context.destination);
  const now = context.currentTime + 0.01;
  const voices = notes.map((note) => sound(context, gain, note, now));
  whenOver(voices, () => gain.disconnect());
  last = performance.now();
}

/** Null when the sound is off, or without an audio device: the site works the same in silence. */
function openAudio(): AudioContext | null {
  if (!soundOn() || typeof AudioContext === "undefined") return null;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume().catch(SILENT);
    return audio;
  } catch {
    return null;
  }
}

function whenOver(
  voices: readonly AudioScheduledSourceNode[],
  then: () => void,
) {
  let sounding = voices.length;
  for (const voice of voices)
    voice.onended = () => {
      if (--sounding === 0) then();
    };
}

/** While an iPhone was asked to play a music in silent mode too. */
let overSilentMode = false;
/** Only Safari lets a page say what its sound is for. */
function audioSession(type: "auto" | "playback") {
  const { audioSession: session } = navigator as Navigator & {
    audioSession?: { type: string };
  };
  if (!session) return;
  session.type = type;
  overSilentMode = type === "playback";
}

let latest = 0;
/**
 * The music the student asked to hear, from the second `from` of it, so an iPhone plays it in
 * silent mode too. The short effects stay mute there, and out of the music. The phone gets its own
 * rule back as soon as the last music ends. The recordings are downloaded first: `heard` says when
 * the music starts, or that it will not. Returns how to stop it.
 */
export function playMusic(
  music: WeekMusic,
  from: number,
  heard: (sounds: boolean) => void,
): () => void {
  const own = ++latest;
  const release = () => {
    if (own === latest) audioSession("auto");
  };
  let stop = SILENT;
  let stopped = false;
  // Both are asked for in the click itself: later, the browser would not let the page play.
  audioSession("playback");
  const context = openAudio();
  last = performance.now();
  const start = async () => {
    if (!context) throw new Error("no audio");
    const recordings = await loadRecordings(context, recordingsOf(music));
    if (stopped) return;
    const out = context.createGain();
    out.connect(context.destination);
    const now = context.currentTime + 0.05;
    const voices = playRecordings(context, out, music, recordings, from, now);
    whenOver(voices, release);
    stop = () => {
      voices.forEach((voice) => voice.stop());
      out.disconnect();
    };
    heard(true);
  };
  start().catch(() => {
    if (stopped) return;
    release();
    heard(false);
  });
  return () => {
    stopped = true;
    stop();
    release();
  };
}

export function play(name: SoundName) {
  playNotes(SOUNDS[name]);
}

/** The record turned by hand, between two grooves. */
export function brush(degrees: number) {
  if (performance.now() - brushed < BRUSH) return;
  brushed = performance.now();
  playNotes([scratchNote(degrees)]);
}

/** The click of a button that has no sound of its own. */
export function clickSound(event: MouseEvent) {
  const target = event.target;
  if (!(target instanceof Element)) return;
  if (!target.closest("button, a, summary, [role=button]")) return;
  // Something louder has just been played for this same click.
  if (performance.now() - last < 60) return;
  play("click");
}
