import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { INSTRUMENTS } from "../../src/app/sound/bands";
import { recordingOf } from "../../src/app/sound/recordings";
import { weekMusic } from "../../src/app/sound/week-music";
import { DAY_BLOCKS } from "../../src/adapters/unb/meeting-time";
import type { Section } from "../../src/engine/section";
import { EMPTY_WEEK } from "../../src/engine/week-mask";

const section: fc.Arbitrary<Section> = fc
  .record({
    unit: fc.constantFrom("MAT", "FGA", "FMD", "BOT", "HIS", "PED", "XYZ"),
    number: fc.integer({ min: 1, max: 9999 }),
    id: fc.integer({ min: 1, max: 60 }),
    blocks: fc.array(
      fc.record({ day: fc.nat(5), block: fc.nat(DAY_BLOCKS.length - 1) }),
      { maxLength: 6 },
    ),
  })
  .map(({ unit, number, id, blocks }) => ({
    course: `${unit}${String(number).padStart(4, "0")}`,
    id: String(id),
    campus: "darcy-ribeiro",
    professors: [],
    room: null,
    seats: null,
    week: EMPTY_WEEK,
    meetings: blocks.map(({ day, block }) => ({
      day,
      block,
      starts: DAY_BLOCKS[block].starts,
      ends: DAY_BLOCKS[block].ends,
    })),
  }));
const week = fc.uniqueArray(section, {
  minLength: 1,
  maxLength: 9,
  selector: ({ course }) => course,
});

describe("the music of any schedule", () => {
  it("fits in 15 seconds, in order, with notes that a recording can give", () => {
    fc.assert(
      fc.property(week, (picks) => {
        const { notes } = weekMusic(picks);
        let before = 0;
        for (const note of notes) {
          expect(note.at).toBeGreaterThanOrEqual(before);
          before = note.at;
          expect(note.at).toBeLessThan(15);
          expect(note.loud).toBeGreaterThan(0);
          if (note.pitch === null) continue;
          expect(Object.hasOwn(INSTRUMENTS, note.plays)).toBe(true);
          expect(note.length).toBeGreaterThan(0);
          // Far from its own note, a recording is no longer the instrument.
          expect(Math.abs(Math.log2(recordingOf(note).rate))).toBeLessThan(1.1);
        }
      }),
    );
  });

  it("does not depend on the order of the courses", () => {
    fc.assert(
      fc.property(week, (picks) => {
        expect(weekMusic([...picks].reverse())).toEqual(weekMusic(picks));
      }),
    );
  });
});
