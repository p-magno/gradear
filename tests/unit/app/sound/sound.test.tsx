// @vitest-environment jsdom
import {
  act,
  cleanup,
  fireEvent,
  render,
  screen,
} from "@testing-library/react";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { parseMeetingTimes } from "../../../../src/adapters/unb/meeting-time";
import { groovesCrossed } from "../../../../src/app/result/geometry";
import { Record } from "../../../../src/app/result/record";
import {
  DAY_LENGTH,
  dayNotes,
  grooveNotes,
  scratchNote,
  pitchAt,
} from "../../../../src/app/sound/notes";
import {
  play,
  playMusic,
  playNotes,
  setSound,
  soundOn,
} from "../../../../src/app/sound/play";
import { SoundButton } from "../../../../src/app/sound/sound-button";
import { useClickSounds, useSound } from "../../../../src/app/sound/use-sound";
import type { Section } from "../../../../src/engine/section";
import type { ScorePart } from "../../../../src/scoring/score";

const started = vi.fn();
const stopped = vi.fn();
const opened = vi.fn();
const closed = vi.fn();
const hissed = vi.fn();
interface Voice {
  onended?: () => void;
}
const voices: Voice[] = [];
const param = () => ({
  value: 0,
  setValueAtTime: vi.fn(),
  linearRampToValueAtTime: vi.fn(),
  exponentialRampToValueAtTime: vi.fn(),
});
const node = (extra = {}) => ({
  connect: (next: unknown) => next,
  disconnect: vi.fn(),
  ...extra,
});
class FakeAudio {
  state = "suspended";
  currentTime = 0;
  destination = {};
  constructor() {
    opened();
  }
  resume = () => Promise.resolve();
  close = () => {
    closed();
    return Promise.resolve();
  };
  sampleRate = 8;
  createGain = () => node({ gain: param() });
  createBiquadFilter = () => node({ frequency: param() });
  createBuffer = (_: number, size: number) => ({
    getChannelData: () => new Float32Array(size),
  });
  createBufferSource = () => node({ start: hissed, stop: stopped });
  createOscillator = () => {
    const frequency = param();
    const voice = node({
      frequency,
      start: () => started(frequency.value),
      stop: stopped,
    });
    voices.push(voice as Voice);
    return voice;
  };
}

beforeEach(() => {
  voices.length = 0;
  localStorage.clear();
  vi.stubGlobal("AudioContext", FakeAudio);
  vi.stubGlobal("matchMedia", () => ({ matches: true }));
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.clearAllMocks();
});

const section = (times: string): Section => ({
  course: "TST0001",
  id: "01",
  campus: "gama",
  room: null,
  seats: null,
  professors: [],
  ...parseMeetingTimes(times),
});
const part = (label: string, points: number, max: number) =>
  ({
    id: label,
    label,
    value: points / max,
    points,
    max,
    explanation: `Explica ${label}.`,
  }) as unknown as ScorePart;
const parts = [part("Sem sábado", 30, 40), part("Dias livres", 5, 20)];

function Site() {
  useClickSounds(useSound().on);
  return (
    <>
      <SoundButton className="" />
      <button type="button">Outro</button>
      <p>Texto</p>
    </>
  );
}

describe("the sound of the site", () => {
  it("starts on, waits for the first click, and stays off once turned off", () => {
    render(<Site />);
    expect(opened).not.toHaveBeenCalled();
    const button = screen.getByRole("button", { name: "Som do site" });
    expect(button.getAttribute("aria-pressed")).toBe("true");
    fireEvent.click(screen.getByRole("button", { name: "Outro" }));
    expect(started).toHaveBeenCalled();
    fireEvent.click(button);
    expect(button.getAttribute("aria-pressed")).toBe("false");
    expect(localStorage.getItem("gradear.sound")).toBe("off");
    started.mockClear();
    play("keep");
    expect(started).not.toHaveBeenCalled();
    fireEvent.click(button);
    expect(started).toHaveBeenCalled();
  });

  it("clicks once for a button, never for text nor over another sound", () => {
    setSound(true);
    render(<Site />);
    const now = vi.spyOn(performance, "now").mockReturnValue(1_000_000);
    fireEvent.click(screen.getByText("Texto"));
    expect(started).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Outro" }));
    expect(started).toHaveBeenCalledTimes(1);
    now.mockReturnValue(1_000_010);
    fireEvent.click(screen.getByRole("button", { name: "Outro" }));
    expect(started).toHaveBeenCalledTimes(1);
    now.mockRestore();
  });

  it("goes on in silence without audio, and keeps the choice without storage", () => {
    setSound(true);
    vi.stubGlobal("AudioContext", undefined);
    expect(() => playNotes([{ pitch: 440, at: 0, length: 1 }])()).not.toThrow();
    const full = vi
      .spyOn(Storage.prototype, "setItem")
      .mockImplementation(() => {
        throw new Error("full");
      });
    setSound(false);
    expect(soundOn()).toBe(false);
    full.mockRestore();
    setSound(false);
  });
});

describe("an iPhone in silent mode", () => {
  const types: string[] = [];
  beforeEach(() => {
    types.length = 0;
    setSound(true);
    vi.stubGlobal("navigator", {
      audioSession: {
        set type(type: string) {
          types.push(type);
        },
      },
    });
  });
  const note = { pitch: 440, at: 0, length: 1 };

  it("plays the week, and gives the phone back when it is paused", () => {
    render(<Record picks={[section("2M12")]} parts={parts} score={50} />);
    fireEvent.click(screen.getByRole("button", { name: "Tocar a grade" }));
    expect(types).toEqual(["playback"]);
    fireEvent.click(screen.getByRole("button", { name: "Pausar" }));
    expect(types).toEqual(["playback", "auto"]);
  });

  it("gives the phone back when the music ends or the sound is turned off", () => {
    playMusic([note]);
    voices.forEach((voice) => voice.onended?.());
    expect(types).toEqual(["playback", "auto"]);
    render(<Record picks={[section("2M12")]} parts={parts} score={50} />);
    types.length = 0;
    fireEvent.click(screen.getByRole("button", { name: "Tocar a grade" }));
    act(() => setSound(false));
    expect(types).toEqual(["playback", "auto"]);
  });

  it("does not let the end of one music silence the next", () => {
    const stop = playMusic([note]);
    const first = voices[0];
    stop();
    playMusic([note]);
    first.onended?.();
    expect(types).toEqual(["playback", "auto", "playback"]);
  });

  it("leaves the short effects out while the music lasts", () => {
    const stop = playMusic([note]);
    started.mockClear();
    play("keep");
    expect(started).not.toHaveBeenCalled();
    stop();
    play("keep");
    expect(started).toHaveBeenCalled();
  });

  it("stays mute for the clicks and when there is nothing to play", () => {
    play("click");
    expect(types).toEqual([]);
    playMusic([])();
    expect(types.at(-1)).not.toBe("playback");
  });

  it("plays as before where the phone cannot be asked", () => {
    vi.stubGlobal("navigator", {});
    playMusic([note]);
    expect(started).toHaveBeenCalledTimes(1);
    play("keep");
    expect(started).toHaveBeenCalledTimes(3);
  });
});

describe("the notes", () => {
  it("are higher with more points and longer with more weight", () => {
    const own = (points: number, max: number) =>
      grooveNotes({ points, max })[0];
    expect(own(9, 10).pitch).toBeGreaterThan(own(1, 10).pitch);
    expect(own(1, 40).length).toBeGreaterThan(own(1, 5).length);
    expect(own(0, 0).pitch).toBe(pitchAt(0));
  });
  it("follow the classes of the day and fit in it", () => {
    const picks = [section("2M12"), section("2N12")];
    const melody = dayNotes(picks, 0).filter((n) => n.voice === "string");
    expect(melody[0].at).toBe(0);
    const night = melody.at(-1)!;
    expect(night.pitch).toBeGreaterThan(melody[0].pitch);
    for (const { at } of dayNotes(picks, 0)) {
      expect(at).toBeGreaterThanOrEqual(0);
      expect(at).toBeLessThan(DAY_LENGTH);
    }
  });
  it("make a free day the party, with whole chords instead of a melody", () => {
    const strings = dayNotes([section("2M12")], 1).filter(
      (n) => n.voice === "string",
    );
    const together = (at: number) => strings.filter((n) => n.at === at).length;
    expect(strings.length).toBeGreaterThan(0);
    expect(strings.every(({ at }) => together(at) === 3)).toBe(true);
  });
  it("close the week with the chord held", () => {
    const last = (day: number) =>
      Math.max(...dayNotes([], day).map((n) => n.at + n.length));
    expect(last(5)).toBeGreaterThan(DAY_LENGTH);
    expect(last(4)).toBeLessThan(DAY_LENGTH);
  });
  it("brush brighter and louder the faster the record goes, up to a limit", () => {
    expect(scratchNote(-20).pitch).toBeGreaterThan(scratchNote(5).pitch);
    expect(scratchNote(20).loud).toBeGreaterThan(scratchNote(5).loud ?? 0);
    expect(scratchNote(500)).toEqual(scratchNote(30));
  });
});

describe("the record", () => {
  it("passes every groove once in a full turn, either way", () => {
    const rings = [0, 1, 2, 3].map((i) => ({ angle: -90 + i * 48 }));
    expect(groovesCrossed(rings, 0, 360)).toEqual([0, 1, 2, 3]);
    expect(groovesCrossed(rings, 10, -350)).toEqual([0, 1, 2, 3]);
    expect(groovesCrossed(rings, 1, 20)).toEqual([]);
    expect(groovesCrossed(rings, 0, -50)).toEqual([0, 1]);
  });

  it("turns with the slider and shows the criterion under the needle", () => {
    setSound(true);
    render(<Record picks={[section("2M12")]} parts={parts} score={50} />);
    const slider = screen.getByRole("slider", { name: "Girar o disco" });
    fireEvent.change(slider, { target: { value: "306" } });
    expect(slider.getAttribute("aria-valuetext")).toContain("306 graus");
    expect(slider.getAttribute("aria-valuetext")).toContain("Dias livres");
    expect(started).toHaveBeenCalledWith(grooveNotes(parts[1])[0].pitch);
  });

  it("turns with a drag, and a short touch turns nothing", () => {
    render(<Record picks={[section("2M12")]} parts={parts} score={50} />);
    const disc = screen.getByTestId("disc");
    disc.setPointerCapture = vi.fn();
    disc.getBoundingClientRect = () => new DOMRect(0, 0, 200, 200);
    const slider = screen.getByRole<HTMLInputElement>("slider");
    fireEvent.pointerDown(disc, {
      isPrimary: true,
      clientX: 200,
      clientY: 100,
    });
    fireEvent.pointerMove(disc, { clientX: 200, clientY: 103 });
    expect(slider.value).toBe("0");
    fireEvent.pointerMove(disc, { clientX: 100, clientY: 200 });
    expect(slider.getAttribute("aria-valuetext")).toContain("90 graus");
    fireEvent.pointerUp(disc);
    fireEvent.pointerMove(disc, { clientX: 0, clientY: 100 });
    expect(slider.getAttribute("aria-valuetext")).toContain("90 graus");
  });

  it("turns with one finger only", () => {
    render(<Record picks={[section("2M12")]} parts={parts} score={50} />);
    const disc = screen.getByTestId("disc");
    disc.getBoundingClientRect = () => new DOMRect(0, 0, 200, 200);
    const slider = screen.getByRole<HTMLInputElement>("slider");
    const send = (type: string, pointerId: number, x: number, y: number) =>
      fireEvent(
        disc,
        Object.assign(
          new MouseEvent(type, { bubbles: true, clientX: x, clientY: y }),
          { pointerId, isPrimary: pointerId === 1 },
        ),
      );
    send("pointerdown", 1, 200, 100);
    send("pointerdown", 2, 100, 0);
    send("pointermove", 2, 0, 100);
    send("pointerup", 2, 0, 100);
    expect(slider.value).toBe("0");
    send("pointermove", 1, 100, 200);
    expect(slider.getAttribute("aria-valuetext")).toContain("90 graus");
  });

  it("pauses when its panel is hidden and starts again with another schedule", async () => {
    const view = (hidden: boolean, code: string) => (
      <div role="region" hidden={hidden}>
        <Record picks={[section(code)]} parts={parts} score={50} />
      </div>
    );
    const { rerender } = render(view(false, "2M12"));
    fireEvent.click(screen.getByRole("button", { name: "Tocar a grade" }));
    rerender(view(true, "2M12"));
    await act(async () => {});
    rerender(view(false, "2M12"));
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    rerender(
      <div role="region">
        <Record
          picks={[{ ...section("4T23"), id: "other" }]}
          parts={parts}
          score={50}
        />
      </div>,
    );
    expect(screen.getByRole("button", { name: "Tocar a grade" })).toBeTruthy();
  });

  it("falls silent at once when the sound is turned off", () => {
    setSound(true);
    play("keep");
    setSound(false);
    expect(closed).toHaveBeenCalled();
  });

  it("plays the week day by day, pauses and ends by itself", () => {
    vi.useFakeTimers();
    setSound(true);
    render(<Record picks={[section("2M12 4T23")]} parts={parts} score={50} />);
    const current = () =>
      screen
        .getAllByRole("listitem")
        .find((li) => li.getAttribute("aria-current"))?.textContent;
    const day = () => act(() => vi.advanceTimersByTime(DAY_LENGTH * 1000));
    fireEvent.click(screen.getByRole("button", { name: "Tocar a grade" }));
    expect(current()).toContain("Segunda");
    // The whole week goes to the audio clock at once, and the days on screen follow it.
    const whole = started.mock.calls.length;
    expect(whole).toBeGreaterThan(0);
    day();
    expect(current()).toContain("Terça");
    expect(started).toHaveBeenCalledTimes(whole);
    fireEvent.click(screen.getByRole("button", { name: "Pausar" }));
    expect(stopped).toHaveBeenCalled();
    day();
    expect(current()).toContain("Terça");
    started.mockClear();
    fireEvent.click(screen.getByRole("button", { name: "Continuar" }));
    // It goes on from Tuesday: Monday is not heard again.
    expect(started.mock.calls.length).toBeGreaterThan(0);
    expect(started.mock.calls.length).toBeLessThan(whole);
    for (let i = 0; i < 5; i++) day();
    // The last chord is still in the air.
    expect(current()).toContain("Sábado");
    day();
    expect(current()).toBeUndefined();
    expect(screen.getByRole("button", { name: "Tocar a grade" })).toBeTruthy();
  });

  it("comes in at the day on screen when the sound is turned on on the way", () => {
    vi.useFakeTimers();
    setSound(false);
    render(<Record picks={[section("2M12")]} parts={parts} score={50} />);
    fireEvent.click(screen.getByRole("button", { name: "Tocar a grade" }));
    act(() => vi.advanceTimersByTime(DAY_LENGTH * 1000));
    expect(started).not.toHaveBeenCalled();
    act(() => setSound(true));
    // Tuesday to Saturday, and not Monday again.
    const tones = [1, 2, 3, 4, 5]
      .flatMap((day) => dayNotes([section("2M12")], day))
      .filter(({ voice }) => voice !== "clap" && voice !== "hat");
    expect(started).toHaveBeenCalledTimes(tones.length);
  });

  it("is brushed when it turns between two grooves", () => {
    const now = vi.spyOn(performance, "now").mockReturnValue(2_000_000);
    setSound(true);
    render(<Record picks={[section("2M12")]} parts={parts} score={50} />);
    fireEvent.change(screen.getByRole("slider"), { target: { value: "12" } });
    fireEvent.change(screen.getByRole("slider"), { target: { value: "24" } });
    // Many small moves are one brush, not a machine gun.
    expect(hissed).toHaveBeenCalledTimes(1);
    now.mockRestore();
    expect(started).not.toHaveBeenCalled();
  });
});
