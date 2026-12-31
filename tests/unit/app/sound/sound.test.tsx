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
import {
  armAngle,
  groovesCrossed,
  needleAt,
} from "../../../../src/app/result/geometry";
import { Record } from "../../../../src/app/result/record";
import {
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
import { ECHO } from "../../../../src/app/sound/recordings";
import { SoundButton } from "../../../../src/app/sound/sound-button";
import { useClickSounds, useSound } from "../../../../src/app/sound/use-sound";
import {
  DAY_LENGTH,
  SIGNATURE_LENGTH,
  weekMusic,
} from "../../../../src/app/sound/week-music";
import type { Section } from "../../../../src/engine/section";
import type { ScorePart } from "../../../../src/scoring/score";

/** The clock of the audio, in seconds. */
let clock = 0;
const started = vi.fn();
const stopped = vi.fn();
/** Only what is silenced now, and not the end each note already has. */
const cut = (at?: number) => void (at === undefined && stopped());
const opened = vi.fn();
const closed = vi.fn();
const hissed = vi.fn();
const fetched = vi.fn();
/** When each recording starts, on the clock of the audio. */
const recorded = vi.fn();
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
/** The browser that does not let the page play. */
let refused = false;
class FakeAudio {
  state = "suspended";
  get currentTime() {
    return clock;
  }
  destination = {};
  constructor() {
    opened();
  }
  answer() {
    if (!refused) this.state = "running";
    return Promise.resolve();
  }
  resume = () => this.answer();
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
  createConvolver = () => node();
  createWaveShaper = () => node();
  createDynamicsCompressor = () =>
    node({
      threshold: param(),
      ratio: param(),
      attack: param(),
      release: param(),
    });
  decodeAudioData = () => Promise.resolve({ recording: true });
  createBufferSource = () => {
    const source: ReturnType<typeof node> & {
      buffer?: { recording?: boolean };
    } = node({
      playbackRate: param(),
      start: (at: number) =>
        source.buffer?.recording ? recorded(at) : hissed(at),
      stop: cut,
    });
    voices.push(source as Voice);
    return source;
  };
  createOscillator = () => {
    const frequency = param();
    const voice = node({
      frequency,
      start: () => started(frequency.value),
      stop: cut,
    });
    voices.push(voice as Voice);
    return voice;
  };
}

beforeEach(() => {
  voices.length = 0;
  clock = 0;
  refused = false;
  localStorage.clear();
  vi.stubGlobal("AudioContext", FakeAudio);
  fetched.mockResolvedValue({
    ok: true,
    arrayBuffer: () => Promise.resolve(new ArrayBuffer(8)),
  });
  vi.stubGlobal("fetch", fetched);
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
/** The recordings are on their way for a moment, even when they come at once. */
const arrive = () => act(async () => void (await vi.waitFor(() => {})));
/** A touch as the browser gives it: React has no time to run the effects before it is over. */
function touch(name: string) {
  const site = globalThis as { IS_REACT_ACT_ENVIRONMENT?: boolean };
  const before = site.IS_REACT_ACT_ENVIRONMENT;
  site.IS_REACT_ACT_ENVIRONMENT = false;
  screen
    .getByRole("button", { name })
    .dispatchEvent(new MouseEvent("click", { bubbles: true }));
  site.IS_REACT_ACT_ENVIRONMENT = before;
}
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
    expect(() => playNotes([{ pitch: 440, at: 0, length: 1 }])).not.toThrow();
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
  const music = weekMusic([section("2M12")]);
  // The phone is given back, whatever the test left playing.
  afterEach(() => playMusic(music, 0, () => {})());
  const start = async (heard = vi.fn()) => {
    const stop = playMusic(music, 0, heard);
    await arrive();
    return { stop, heard };
  };
  const end = (from = 0) =>
    voices.slice(from).forEach((voice) => voice.onended?.());

  it("is asked in the click itself, and gets the phone back on a pause", async () => {
    render(<Record picks={[section("2M12")]} parts={parts} score={50} />);
    setSound(false);
    setSound(true);
    opened.mockClear();
    touch("Tocar a grade");
    // Nothing else has run yet: after the click, the phone could refuse.
    expect(opened).toHaveBeenCalledOnce();
    expect(types).toEqual(["playback"]);
    await arrive();
    fireEvent.click(screen.getByRole("button", { name: "Pausar" }));
    expect(types).toEqual(["playback", "auto"]);
    expect(stopped).toHaveBeenCalled();
  });

  it("gives the phone back when the music ends or the sound is turned off", async () => {
    await start();
    expect(types).toEqual(["playback"]);
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    end();
    // The echo of the last note is still in the room.
    expect(types).toEqual(["playback"]);
    vi.advanceTimersByTime(ECHO * 1000);
    expect(types).toEqual(["playback", "auto"]);
    vi.useRealTimers();
    render(<Record picks={[section("2M12")]} parts={parts} score={50} />);
    types.length = 0;
    fireEvent.click(screen.getByRole("button", { name: "Tocar a grade" }));
    await arrive();
    act(() => setSound(false));
    expect(types).toEqual(["playback", "auto"]);
  });

  it("does not let the end of one music silence the next", async () => {
    const first = await start();
    const count = voices.length;
    first.stop();
    await start();
    voices.slice(0, count).forEach((voice) => voice.onended?.());
    expect(types).toEqual(["playback", "auto", "playback"]);
  });

  it("starts nothing when it is stopped before the recordings come", async () => {
    const heard = vi.fn();
    playMusic(music, 0, heard)();
    await arrive();
    expect(recorded).not.toHaveBeenCalled();
    expect(heard).not.toHaveBeenCalled();
    expect(types).toEqual(["playback", "auto"]);
  });

  it("leaves the short effects out while the music lasts", async () => {
    const { stop } = await start();
    play("keep");
    expect(started).not.toHaveBeenCalled();
    stop();
    play("keep");
    expect(started).toHaveBeenCalled();
  });

  it("stays mute for the clicks", () => {
    play("click");
    expect(types).toEqual([]);
  });

  it("gives the phone back when there is no audio at all", async () => {
    setSound(false);
    setSound(true);
    vi.stubGlobal("AudioContext", undefined);
    const { heard } = await start();
    expect(heard).toHaveBeenCalledExactlyOnceWith("refused");
    expect(types).toEqual(["playback", "auto"]);
  });

  it("lets the last note and its echo end, and cuts them on a pause", async () => {
    const { stop } = await start();
    clock = 6 * DAY_LENGTH + SIGNATURE_LENGTH;
    stop();
    expect(stopped).not.toHaveBeenCalled();
    expect(types).toEqual(["playback"]);
    clock = 0;
    const paused = await start();
    clock = 6 * DAY_LENGTH;
    paused.stop();
    expect(stopped).toHaveBeenCalled();
    expect(types).toEqual(["playback", "auto"]);
  });

  it("plays as before where the phone cannot be asked", async () => {
    vi.stubGlobal("navigator", {});
    const { heard } = await start();
    expect(heard).toHaveBeenCalledExactlyOnceWith("playing");
    expect(recorded).toHaveBeenCalledTimes(music.notes.length);
    play("keep");
    expect(started).toHaveBeenCalledTimes(2);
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
  it("brush brighter and louder the faster the record goes, up to a limit", () => {
    expect(scratchNote(-20).pitch).toBeGreaterThan(scratchNote(5).pitch);
    expect(scratchNote(20).loud).toBeGreaterThan(scratchNote(5).loud ?? 0);
    expect(scratchNote(500)).toEqual(scratchNote(30));
  });
});

describe("the record", () => {
  it("passes every groove once in a full turn, either way", () => {
    const rings = [0, 1, 2, 3].map((i) => ({ angle: -90 + i * 48 }));
    expect(groovesCrossed(rings, 0, 360, -90)).toEqual([0, 1, 2, 3]);
    expect(groovesCrossed(rings, 10, -350, -90)).toEqual([0, 1, 2, 3]);
    expect(groovesCrossed(rings, 1, 20, -90)).toEqual([]);
    expect(groovesCrossed(rings, 0, -50, -90)).toEqual([0, 1]);
  });

  it("turns with the slider and shows the criterion under the needle", () => {
    setSound(true);
    render(<Record picks={[section("2M12")]} parts={parts} score={50} />);
    const slider = screen.getByRole("slider", { name: "Girar o disco" });
    // The second groove starts at -42, and the needle of the first day is close to 13.
    fireEvent.change(slider, { target: { value: "60" } });
    expect(slider.getAttribute("aria-valuetext")).toContain("60 graus");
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

  it("reads the groove under the needle the student sees, also on a record stopped half way", () => {
    render(<Record picks={[section("2M12")]} parts={parts} score={50} />);
    const slider = screen.getByRole("slider");
    // The music was paused with the record a third of a turn ahead of the slider.
    const spin = 120;
    const cos = Math.cos((spin * Math.PI) / 180);
    const sin = Math.sin((spin * Math.PI) / 180);
    vi.stubGlobal("getComputedStyle", () => ({
      transform: `matrix(${cos}, ${sin}, ${-sin}, ${cos}, 0, 0)`,
    }));
    const toSecond = needleAt(0).angle - -42 - spin;
    const at = (turn: number) => String(((Math.round(turn) % 360) + 360) % 360);
    fireEvent.change(slider, { target: { value: at(toSecond + 6) } });
    expect(slider.getAttribute("aria-valuetext")).not.toContain("Dias livres");
    fireEvent.change(slider, { target: { value: at(toSecond - 6) } });
    expect(slider.getAttribute("aria-valuetext")).toContain("Dias livres");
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

  const current = () =>
    screen
      .getAllByRole("listitem")
      .find((li) => li.getAttribute("aria-current"))?.textContent;
  const wait = (seconds: number) =>
    act(() => vi.advanceTimersByTime(seconds * 1000));
  const arm = () =>
    parseFloat(screen.getByTestId("tonearm").style.rotate).toFixed(2);
  const at = (day: number | null) => armAngle(day).toFixed(2);
  const press = async (name: string) => {
    fireEvent.click(screen.getByRole("button", { name }));
    await arrive();
  };

  it("plays the week day by day, pauses and ends by itself", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    setSound(true);
    const picks = [section("2M12 4T23")];
    const { notes } = weekMusic(picks);
    render(<Record picks={picks} parts={parts} score={50} />);
    expect(arm()).toBe(at(null));
    await press("Tocar a grade");
    expect(current()).toContain("Segunda");
    expect(arm()).toBe(at(0));
    // The whole week goes to the audio clock at once, and the days on screen follow it.
    expect(recorded).toHaveBeenCalledTimes(notes.length);
    wait(DAY_LENGTH);
    expect(current()).toContain("Terça");
    expect(recorded).toHaveBeenCalledTimes(notes.length);
    await press("Pausar");
    expect(stopped).toHaveBeenCalled();
    wait(DAY_LENGTH);
    expect(current()).toContain("Terça");
    expect(arm()).toBe(at(1));
    recorded.mockClear();
    await press("Continuar");
    // It goes on from Tuesday: Monday is not heard again.
    const rest = notes.filter(({ at }) => at >= DAY_LENGTH);
    expect(recorded).toHaveBeenCalledTimes(rest.length);
    expect(recorded.mock.calls[0][0]).toBeLessThan(0.1);
    for (let i = 0; i < 4; i++) wait(DAY_LENGTH);
    expect(current()).toContain("Sábado");
    wait(DAY_LENGTH);
    // The signature is still in the air.
    expect(current()).toContain("Sábado");
    expect(arm()).toBe(at(5));
    wait(SIGNATURE_LENGTH);
    expect(current()).toBeUndefined();
    expect(arm()).toBe(at(null));
    expect(screen.getByRole("button", { name: "Tocar a grade" })).toBeTruthy();
  });

  it("waits on Monday for the recordings, and downloads each one once", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    setSound(true);
    let come = () => {};
    fetched.mockReturnValue(
      new Promise((resolve) => {
        come = () =>
          resolve({ ok: true, arrayBuffer: async () => new ArrayBuffer(8) });
      }),
    );
    // No other test plays the band of this area, so nothing is in the memory of the page.
    const picks = [{ ...section("2M12"), course: "PRO0011" }];
    render(<Record picks={picks} parts={parts} score={50} />);
    await press("Tocar a grade");
    expect(screen.getByText("Buscando os instrumentos…")).toBeTruthy();
    wait(DAY_LENGTH * 3);
    expect(current()).toContain("Segunda");
    expect(arm()).toBe(at(0));
    come();
    await arrive();
    expect(screen.getByText(/soa como Arquitetura e design/)).toBeTruthy();
    wait(DAY_LENGTH);
    expect(current()).toContain("Terça");
    const files = fetched.mock.calls.map(([file]) => file);
    expect(files).toContain("/sounds/triangle.mp3");
    await press("Pausar");
    await press("Continuar");
    expect(fetched).toHaveBeenCalledTimes(new Set(files).size);
  });

  it("says that the browser refused the sound, and the week does not go by", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    setSound(false);
    setSound(true);
    refused = true;
    render(<Record picks={[section("2M12")]} parts={parts} score={50} />);
    await press("Tocar a grade");
    expect(screen.getByText(/não liberou o som/)).toBeTruthy();
    expect(recorded).not.toHaveBeenCalled();
    wait(DAY_LENGTH * 2);
    expect(current()).toBeUndefined();
    expect(arm()).toBe(at(null));
    // Another touch is another chance.
    refused = false;
    await press("Tocar a grade");
    expect(screen.queryByText(/não liberou o som/)).toBeNull();
    expect(recorded).toHaveBeenCalled();
  });

  it("does not wait for ever for a browser that never answers", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    setSound(false);
    setSound(true);
    vi.spyOn(FakeAudio.prototype, "answer").mockReturnValue(
      new Promise(() => {}),
    );
    render(<Record picks={[section("2M12")]} parts={parts} score={50} />);
    await press("Tocar a grade");
    expect(screen.getByText("Buscando os instrumentos…")).toBeTruthy();
    wait(4);
    await arrive();
    expect(screen.getByText(/não liberou o som/)).toBeTruthy();
    vi.restoreAllMocks();
  });

  it("makes no click of its own when the week is played", async () => {
    setSound(true);
    render(
      <>
        <Site />
        <Record picks={[section("2M12")]} parts={parts} score={50} />
      </>,
    );
    // Long after any other sound of the page.
    const now = vi.spyOn(performance, "now").mockReturnValue(9_000_000);
    touch("Tocar a grade");
    expect(started).not.toHaveBeenCalled();
    now.mockRestore();
    await arrive();
  });

  it("gives up on a network that is stuck, and the next try asks again", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    setSound(true);
    const limit = new AbortController();
    const timeout = vi
      .spyOn(AbortSignal, "timeout")
      .mockReturnValue(limit.signal);
    fetched.mockImplementation(
      (_: string, { signal }: RequestInit = {}) =>
        new Promise((_resolve, reject) =>
          signal?.addEventListener("abort", () => reject(new Error("late"))),
        ),
    );
    const picks = [{ ...section("2M12"), course: "PED0060" }];
    render(<Record picks={picks} parts={parts} score={50} />);
    await press("Tocar a grade");
    // The arm does the same as the button, so both say that they wait.
    const busy = () =>
      ["Pausar", "Braço do disco: pausar"].map((name) =>
        screen.getByRole("button", { name }).getAttribute("aria-busy"),
      );
    expect(busy()).toEqual(["true", "true"]);
    limit.abort();
    await arrive();
    expect(screen.getByText(/Os instrumentos não chegaram/)).toBeTruthy();
    expect(busy()).toEqual(["false", "false"]);
    timeout.mockRestore();
    fetched.mockReset().mockResolvedValue({
      ok: true,
      arrayBuffer: async () => new ArrayBuffer(8),
    });
    await press("Pausar");
    await press("Continuar");
    expect(fetched).toHaveBeenCalled();
    expect(recorded).toHaveBeenCalled();
  });

  it("announces only what happens to the sound, and not the band", () => {
    render(<Record picks={[section("2M12")]} parts={parts} score={50} />);
    const band = screen.getByText(/Esta grade soa como/);
    expect(band.closest("[aria-live], [role=status]")).toBeNull();
  });

  it("goes through the week in silence when the recordings do not come", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    setSound(true);
    fetched.mockResolvedValue({ ok: false, status: 503 });
    const picks = [{ ...section("2M12"), course: "MUS1054" }];
    render(<Record picks={picks} parts={parts} score={50} />);
    await press("Tocar a grade");
    expect(screen.getByText(/Os instrumentos não chegaram/)).toBeTruthy();
    expect(recorded).not.toHaveBeenCalled();
    wait(DAY_LENGTH);
    expect(current()).toContain("Terça");
    expect(arm()).toBe(at(1));
    // Another try asks for them again.
    fetched.mockResolvedValue({
      ok: true,
      arrayBuffer: async () => new ArrayBuffer(8),
    });
    await press("Pausar");
    await press("Continuar");
    expect(recorded).toHaveBeenCalled();
  });

  it("comes in at the day on screen when the sound is turned on on the way", async () => {
    vi.useFakeTimers({ toFake: ["setTimeout", "clearTimeout"] });
    setSound(false);
    const picks = [section("2M12")];
    render(<Record picks={picks} parts={parts} score={50} />);
    await press("Tocar a grade");
    wait(DAY_LENGTH);
    expect(recorded).not.toHaveBeenCalled();
    expect(fetched).not.toHaveBeenCalled();
    act(() => setSound(true));
    await arrive();
    // Tuesday to Saturday, and not Monday again.
    const rest = weekMusic(picks).notes.filter(({ at }) => at >= DAY_LENGTH);
    expect(recorded).toHaveBeenCalledTimes(rest.length);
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
