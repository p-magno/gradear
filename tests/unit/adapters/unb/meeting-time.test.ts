import { describe, expect, it } from "vitest";
import {
  meetingsOf,
  parseMeetingTimes,
} from "../../../../src/adapters/unb/meeting-time";
import { clashes, weekOf } from "../../../../src/engine/week-mask";

describe("parseMeetingTimes", () => {
  it("reads every weekday and every block of one code", () => {
    expect(parseMeetingTimes("24T23").meetings).toEqual([
      { day: 0, block: 6, starts: "14:00", ends: "14:55" },
      { day: 0, block: 7, starts: "14:55", ends: "15:50" },
      { day: 2, block: 6, starts: "14:00", ends: "14:55" },
      { day: 2, block: 7, starts: "14:55", ends: "15:50" },
    ]);
  });
  it("joins the codes of a section that crosses the shifts", () => {
    const { meetings, week } = parseMeetingTimes("35M5 35T1");
    expect(meetings.map((m) => `${m.day} ${m.starts}`)).toEqual([
      "1 12:00",
      "1 12:55",
      "3 12:00",
      "3 12:55",
    ]);
    expect(week).toEqual([0, 0b110000, 0, 0b110000, 0, 0]);
  });
  it("keeps neighbouring blocks of neighbouring days apart", () => {
    expect(parseMeetingTimes("23M12").week).toEqual([0b11, 0b11, 0, 0, 0, 0]);
  });
  it("gives the same answer for lower case and extra spaces", () => {
    expect(parseMeetingTimes("  24t23   6m12 ")).toEqual(
      parseMeetingTimes("24T23 6M12"),
    );
  });
  it("counts a repeated block once", () => {
    expect(parseMeetingTimes("2M11 2M1")).toEqual(parseMeetingTimes("2M1"));
  });
  it.each([
    ["M1", 0, "08:00", "08:55"],
    ["M2", 1, "08:55", "09:50"],
    ["M3", 2, "10:00", "10:55"],
    ["M4", 3, "10:55", "11:50"],
    ["M5", 4, "12:00", "12:55"],
    ["T1", 5, "12:55", "13:50"],
    ["T2", 6, "14:00", "14:55"],
    ["T3", 7, "14:55", "15:50"],
    ["T4", 8, "16:00", "16:55"],
    ["T5", 9, "16:55", "17:50"],
    ["T6", 10, "18:00", "18:55"],
    ["N1", 11, "19:00", "19:50"],
    ["N2", 12, "19:50", "20:40"],
    ["N3", 13, "20:50", "21:40"],
    ["N4", 14, "21:40", "22:30"],
  ])("knows the hours of %s", (slot, block, starts, ends) => {
    expect(parseMeetingTimes(`7${slot}`).meetings).toEqual([
      { day: 5, block, starts, ends },
    ]);
  });
  it("returns a week the engine can compare", () => {
    const { meetings, week } = parseMeetingTimes("46T23");
    expect(week).toEqual(weekOf(meetings));
    expect(clashes(week, parseMeetingTimes("4T3").week)).toBe(true);
    expect(clashes(week, parseMeetingTimes("4T4").week)).toBe(false);
  });

  it.each(["", "   "])("rejects a blank code: %o", (code) => {
    expect(() => parseMeetingTimes(code)).toThrow(/no meeting time/i);
  });
  it.each([
    "24X23", // no such shift
    "1M1", // Sunday
    "8M1",
    "2M6", // the morning has five blocks
    "2M0",
    "2T7", // not in UnB's timetable
    "2N5",
    "M12",
    "24T",
    "2N12(ICC ANF.15)", // the room belongs in its own field
  ])("rejects %s instead of skipping it", (code) => {
    expect(() => parseMeetingTimes(`2M1 ${code}`)).toThrow(
      /unknown meeting time/i,
    );
  });
  it("names the part it could not read", () => {
    expect(() => parseMeetingTimes("24T23 2T7")).toThrow('"2T7"');
  });
});

describe("meetingsOf", () => {
  it("gives the hours of the blocks marked on a week", () => {
    const { meetings, week } = parseMeetingTimes("24M12 7N4");
    expect(meetingsOf(week)).toEqual(meetings);
  });
  it("is nothing for an empty week, and leaves out a block no day has", () => {
    expect(meetingsOf([0, 0, 0, 0, 0, 0])).toEqual([]);
    expect(meetingsOf([1 << 15, 0, 0, 0, 0, 0])).toEqual([]);
  });
});
