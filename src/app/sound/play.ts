import { type Note, SOUNDS, type SoundName } from "./notes";

/** The choice stays on the device, like the theme (ADR 0012). On until the student turns it off. */
const KEY = "gradear.sound";
const VOLUME = 0.07;

/** Only set when the storage refuses to save: the choice then lasts until the page reloads. */
let memory: boolean | null = null;
const SILENT = () => {};
let audio: AudioContext | null = null;
let last = -Infinity;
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

/**
 * Plays the notes if the sound is on, and returns how to stop them. It only follows something the
 * student did (a click, a key, a drag, "Tocar a grade"), never the opening of a page.
 */
export function playNotes(notes: readonly Note[]): () => void {
  if (notes.length === 0 || !soundOn() || typeof AudioContext === "undefined")
    return SILENT;
  try {
    audio ??= new AudioContext();
    if (audio.state === "suspended") void audio.resume().catch(SILENT);
    const context = audio;
    const now = context.currentTime + 0.01;
    const gain = context.createGain();
    gain.gain.value = VOLUME;
    gain.connect(context.destination);
    const voices = notes.map(({ pitch, at, length }) => {
      const voice = context.createOscillator();
      const shape = context.createGain();
      voice.type = "triangle";
      voice.frequency.value = pitch;
      // It rises and fades, as a sudden start or end is heard as a crack.
      shape.gain.setValueAtTime(0, now + at);
      shape.gain.linearRampToValueAtTime(1, now + at + 0.012);
      shape.gain.exponentialRampToValueAtTime(0.001, now + at + length + 0.05);
      voice.connect(shape).connect(gain);
      voice.start(now + at);
      voice.stop(now + at + length + 0.06);
      return voice;
    });
    let sounding = voices.length;
    for (const voice of voices)
      voice.onended = () => {
        if (--sounding === 0) gain.disconnect();
      };
    last = performance.now();
    return () => {
      voices.forEach((voice) => voice.stop());
      gain.disconnect();
    };
  } catch {
    // No audio device, or too many contexts: the site works the same in silence.
    return SILENT;
  }
}

export function play(name: SoundName) {
  playNotes(SOUNDS[name]);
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
