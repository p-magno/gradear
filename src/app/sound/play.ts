import {
  type Note,
  SOUNDS,
  type SoundName,
  type Voice,
  scratchNote,
} from "./notes";
import {
  ECHO,
  loadRecordings,
  playRecordings,
  recordingsOf,
} from "./recordings";
import { DAYS, DAY_LENGTH, SIGNATURE_LENGTH } from "./week-music";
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
    // Also "interrupted", which only an iPhone says, after a call.
    if (audio.state !== "running") void audio.resume().catch(SILENT);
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

/**
 * Called in the click that asks for the music: later, a browser may not let the page play. An
 * iPhone is asked to play it in silent mode too.
 */
export function askForMusic(): AudioContext | null {
  if (!soundOn()) return null;
  if (!overSilentMode) audioSession("playback");
  // The click of the button itself is not heard.
  last = performance.now();
  return openAudio();
}

class Refused extends Error {}
/** How long the browser has to let the page play, in milliseconds. */
const PATIENCE = 3000;

/** A context that is not running plays nothing, and says nothing about it. */
async function running(context: AudioContext) {
  let timer: ReturnType<typeof setTimeout> | undefined;
  const late = new Promise<void>((resolve) => {
    timer = setTimeout(resolve, PATIENCE);
  });
  // The promise of a browser that refuses may never be answered.
  if (context.state !== "running")
    await Promise.race([context.resume().catch(SILENT), late]);
  clearTimeout(timer);
  if (context.state !== "running") throw new Refused();
}

/** What became of the music: it starts, its recordings did not come, or the browser refused it. */
export type Outcome = "playing" | "failed" | "refused";

/** The screen counts the time with another clock: this much before the end is the end, in seconds. */
const NEARLY = 0.1;

let latest = 0;
/**
 * The music the student asked to hear, from the second `from` of it. The short effects stay out of
 * it, and mute in silent mode. The phone gets its own rule back when the last music and its echo
 * end. The recordings are downloaded first: `heard` says when the music starts, or why it will
 * not. Returns how to stop it; at the end of the music, the last note is left to fade.
 */
export function playMusic(
  music: WeekMusic,
  from: number,
  heard: (outcome: Outcome) => void,
): () => void {
  const own = ++latest;
  const release = () => {
    if (own === latest) audioSession("auto");
  };
  let stop = SILENT;
  let stopped = false;
  const context = askForMusic();
  const start = async () => {
    if (!context) throw new Refused();
    const [recordings] = await Promise.all([
      loadRecordings(context, recordingsOf(music)),
      running(context),
    ]);
    if (stopped) return;
    const out = context.createGain();
    out.connect(context.destination);
    const now = context.currentTime + 0.05;
    const voices = playRecordings(context, out, music, recordings, from, now);
    const ends = now + DAYS * DAY_LENGTH + SIGNATURE_LENGTH - from;
    const finish = () => {
      out.disconnect();
      release();
    };
    whenOver(voices, () => setTimeout(finish, ECHO * 1000));
    stop = () => {
      if (context.currentTime >= ends - NEARLY) return;
      voices.forEach((voice) => voice.stop());
      finish();
    };
    heard("playing");
  };
  stop = release;
  start().catch((error: unknown) => {
    if (stopped) return;
    release();
    heard(error instanceof Refused ? "refused" : "failed");
  });
  return () => {
    stopped = true;
    stop();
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
