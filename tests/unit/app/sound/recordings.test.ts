import { describe, expect, it, vi } from "vitest";
import {
  BANDS,
  INSTRUMENTS,
  PERCUSSION,
} from "../../../../src/app/sound/bands";
import {
  addressOf,
  playRecordings,
  recordingOf,
  recordingsOf,
} from "../../../../src/app/sound/recordings";
import type { WeekMusic } from "../../../../src/app/sound/week-music";

describe("the recording of a note", () => {
  it("is the nearest one, brought to the note", () => {
    const [low, , high] = INSTRUMENTS.marimba.pitches;
    expect(recordingOf({ plays: "marimba", pitch: low })).toEqual({
      file: "marimba_1",
      rate: 1,
    });
    expect(recordingOf({ plays: "marimba", pitch: high + 12 })).toEqual({
      file: "marimba_3",
      rate: expect.closeTo(2),
    });
    expect(recordingOf({ plays: "marimba", pitch: low - 12 }).rate).toBeCloseTo(
      0.5,
    );
  });

  it("is the only one of a drum", () => {
    expect(recordingOf({ plays: "kick", pitch: null })).toEqual({
      file: "kick",
      rate: 1,
    });
  });

  it("is asked for once, whatever the number of notes", () => {
    const kick = { plays: "kick", pitch: null, at: 0, loud: 1 } as const;
    const notes = [kick, { ...kick, plays: "clap" } as const, kick];
    expect(recordingsOf({ notes })).toEqual(["kick", "clap"]);
    expect(addressOf("kick")).toBe("/sounds/kick.mp3");
  });
});

describe("the mixture", () => {
  const made: Record<string, unknown[]> = {};
  const param = () => ({
    value: 0,
    setValueAtTime: vi.fn(),
    exponentialRampToValueAtTime: vi.fn(),
  });
  function node<T extends object>(kind: string, extra: T) {
    const own = { connect: vi.fn(), start: vi.fn(), stop: vi.fn(), ...extra };
    (made[kind] ??= []).push(own);
    return own;
  }
  const context = {
    sampleRate: 100,
    createGain: () => node("gain", { gain: param() }),
    createBufferSource: () =>
      node("source", { buffer: null, playbackRate: param() }),
    createDynamicsCompressor: () =>
      node("limit", {
        threshold: param(),
        ratio: param(),
        attack: param(),
        release: param(),
      }),
    createWaveShaper: () => node("ceiling", { curve: null }),
    createConvolver: () => node("room", { buffer: null }),
    createBuffer: (_: number, size: number) => {
      const sides = [new Float32Array(size), new Float32Array(size)];
      return { getChannelData: (side: number) => sides[side] };
    },
  } as unknown as BaseAudioContext;
  const music = (area: WeekMusic["area"]): WeekMusic => ({
    area,
    notes: [
      { plays: "kick", pitch: null, at: 0, loud: 1 },
      { plays: "harp", pitch: 13.88, at: 2, length: 0.5, loud: 0.5 },
      { plays: "kick", pitch: null, at: 4, loud: 0.5 },
    ],
  });
  const harp = { harp: true } as unknown as AudioBuffer;
  const mix = (area: WeekMusic["area"], from = 0) => {
    for (const kind in made) delete made[kind];
    const out = node("out", {});
    const sources = playRecordings(
      context,
      out as unknown as AudioNode,
      music(area),
      new Map([["harp_3", harp]]),
      from,
      10,
    );
    return { sources, out };
  };
  type Fake = {
    start: ReturnType<typeof vi.fn>;
    stop: ReturnType<typeof vi.fn>;
    connect: ReturnType<typeof vi.fn>;
    buffer: AudioBuffer;
    playbackRate: { value: number };
    gain: ReturnType<typeof param>;
  };
  const all = (kind: string) => (made[kind] ?? []) as Fake[];

  it("starts each note in its time, counted from where the music goes on", () => {
    const { sources } = mix("engineering", 2);
    expect(sources).toHaveLength(2);
    expect(all("source").map(({ start }) => start.mock.calls[0][0])).toEqual([
      10, 12,
    ]);
  });

  it("holds a note for its length and lets it fade; a drum is never cut", () => {
    mix("engineering");
    const [kick, note] = all("source");
    const { level, release } = INSTRUMENTS.harp;
    expect(kick.stop).not.toHaveBeenCalled();
    expect(note.stop).toHaveBeenCalledWith(12.5 + release);
    expect(note.buffer).toBe(harp);
    expect(note.playbackRate.value).toBeCloseTo(2 ** (2 / 12));
    const [, shapeOfKick, shape] = all("gain");
    expect(shapeOfKick.gain.value).toBe(PERCUSSION.kick);
    expect(shape.gain.setValueAtTime.mock.calls).toEqual([
      [level * 0.5, 12],
      [level * 0.5, 12.5],
    ]);
    expect(shape.gain.exponentialRampToValueAtTime).toHaveBeenCalledWith(
      0.001,
      12.5 + release,
    );
  });

  it("never goes over the top of the speaker, and leaves the rest as it is", () => {
    const { out } = mix("engineering");
    const [ceiling] = made.ceiling as { curve: Float32Array }[];
    expect((ceiling as unknown as Fake).connect).toHaveBeenCalledWith(out);
    const { curve } = ceiling;
    const middle = (curve.length - 1) / 2;
    const after = (level: number) => curve[middle + level * middle];
    expect(after(0)).toBe(0);
    expect(after(0.5)).toBe(0.5);
    expect(after(-0.75)).toBe(-0.75);
    expect(after(1)).toBeLessThan(10 ** (-1 / 20));
    expect(after(1)).toBeGreaterThan(after(0.875));
    expect(after(-1)).toBe(-after(1));
  });

  it("goes through the limit of the speaker at the loudness of the band", () => {
    mix("engineering");
    const [band] = all("gain");
    const [limit] = all("limit");
    expect(band.gain.value).toBe(BANDS.engineering.gain);
    expect(band.connect).toHaveBeenCalledWith(limit);
    expect(limit.connect).toHaveBeenCalledWith(made.ceiling[0]);
    expect(all("room")).toHaveLength(0);
  });

  it("puts a band in its room, which fades to silence", () => {
    mix("society");
    const [, send] = all("gain");
    const [room] = all("room");
    expect(send.gain.value).toBe(BANDS.society.room);
    expect(send.connect).toHaveBeenCalledWith(room);
    expect(room.connect).toHaveBeenCalledWith(all("limit")[0]);
    const echo = room.buffer.getChannelData(1);
    expect(echo).toHaveLength(140);
    const loudest = (from: number, to: number) =>
      Math.max(...echo.slice(from, to).map(Math.abs));
    expect(loudest(0, 40)).toBeGreaterThan(0);
    expect(loudest(120, 140)).toBeLessThan(loudest(0, 40));
  });
});
