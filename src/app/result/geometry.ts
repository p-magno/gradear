import { DAY_BLOCKS } from "../../adapters/unb/meeting-time";
import type { Section } from "../../engine/section";
import { spansOf } from "../../text/format";

const FIRST_RADIUS = 180;
const RING_STEP = 15;
/** The label of the record reaches 80; a groove is 7 wide on each side. */
const LAST_RADIUS = 92;
/** How much of a circle the longest groove may use. */
const FILL = 0.88;
/** Where the evening starts, and the end of the last evening block. */
const EVENING = DAY_BLOCKS.findIndex(({ starts }) => starts >= "18:00");
const DAY_START = 8 * 60;
const AFTERNOON_END = 18 * 60;

export interface Ring {
  readonly radius: number;
  readonly angle: number;
  /** The arc, in the units of the drawing: the length is the weight. */
  readonly length: number;
  /** The part of the arc that is lit: the points won. */
  readonly lit: number;
}

/** One ring for each Criterion, all on the same scale, so that a longer arc is a bigger weight. */
export function grooveRings(
  parts: readonly { readonly max: number; readonly points: number }[],
): Ring[] {
  // Many criteria: the grooves get closer, so that none goes under the label.
  const step = Math.min(
    RING_STEP,
    (FIRST_RADIUS - LAST_RADIUS) / Math.max(1, parts.length - 1),
  );
  const radius = (i: number) => FIRST_RADIUS - i * step;
  const unit = Math.min(
    ...parts.map(({ max }, i) => (2 * Math.PI * radius(i) * FILL) / max),
  );
  return parts.map(({ max, points }, i) => ({
    radius: radius(i),
    angle: -90 + i * 48,
    length: unit * max,
    lit: unit * points,
  }));
}

/**
 * The grooves whose start went under the needle, at the top, while the record turned between
 * these two angles, in degrees. One full turn passes every groove once.
 */
export function groovesCrossed(
  rings: readonly Pick<Ring, "angle">[],
  from: number,
  to: number,
): number[] {
  return rings.flatMap(({ angle }, i) => {
    const turns = (at: number) => Math.floor((at + 90 + angle) / 360);
    return turns(from) === turns(to) ? [] : [i];
  });
}

export function minutesOf(time: string): number {
  const [hours, minutes] = time.split(":").map(Number);
  return hours * 60 + minutes;
}

/** From 8:00 to the end of the last class: the night shows only when there is a class in it. */
export function waveRange(picks: readonly Section[]): [number, number] {
  const night = picks.some(({ meetings }) =>
    meetings.some(({ block }) => block >= EVENING),
  );
  const last = DAY_BLOCKS.at(-1)?.ends ?? "22:30";
  return [DAY_START, night ? minutesOf(last) : AFTERNOON_END];
}

export interface Span {
  readonly starts: number;
  readonly ends: number;
}

/** The classes of one day, in minutes. */
export function daySpans(picks: readonly Section[], day: number): Span[] {
  return picks
    .flatMap(({ meetings }) => spansOf(meetings))
    .filter((span) => span.day === day)
    .map(({ starts, ends }) => ({
      starts: minutesOf(starts),
      ends: minutesOf(ends),
    }))
    .sort((a, b) => a.starts - b.starts);
}

/** Bar heights, from 2.2 (silence) to about 56: the sound of a class is a swell. */
export function waveBars(
  spans: readonly Span[],
  from: number,
  to: number,
  count = 34,
): number[] {
  return Array.from({ length: count }, (_, i) => {
    const t = from + ((i + 0.5) * (to - from)) / count;
    const span = spans.find(({ starts, ends }) => starts <= t && ends > t);
    if (!span) return 2.2;
    const progress = (t - span.starts) / (span.ends - span.starts);
    return (
      9 +
      47 *
        Math.sin(progress * Math.PI) ** 0.62 *
        (0.79 + 0.21 * Math.cos(i * 2.5))
    );
  });
}
