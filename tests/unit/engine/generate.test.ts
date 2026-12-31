import { describe, expect, it } from "vitest";
import { type Rules, generateSchedules } from "../../../src/engine/generate";
import type { Section } from "../../../src/engine/section";
import { weekOf } from "../../../src/engine/week-mask";

const rules: Rules = {
  credits: { min: 4, max: 24 },
  travelMinutes: () => 0,
  required: [],
  keep: 10,
};
const everyScheduleIsWorthTheSame = () => 0;

function section(id: string, day: number, block: number): Section {
  const meetings = [{ day, block, starts: "08:00", ends: "08:55" }];
  return {
    course: id.split("-")[0],
    id,
    campus: "gama",
    meetings,
    week: weekOf(meetings),
    professors: [],
    room: null,
    seats: null,
  };
}
function course(code: string, credits: number, ...sections: Section[]) {
  return { code, credits, sections };
}
function names(schedules: readonly { picks: readonly Section[] }[]) {
  return schedules.map(({ picks }) => picks.map((s) => s.id).join("+")).sort();
}

const ed1 = course("ED1", 4, section("ed1-a", 0, 0), section("ed1-b", 1, 0));
const md2 = course("MD2", 4, section("md2-a", 0, 0));

describe("generateSchedules", () => {
  it("builds every possible set, with at most one section per course", () => {
    const { schedules, found } = generateSchedules(
      [ed1, md2],
      rules,
      everyScheduleIsWorthTheSame,
    );
    expect(names(schedules)).toEqual([
      "ed1-a",
      "ed1-b",
      "ed1-b+md2-a",
      "md2-a",
    ]);
    expect(found).toBe(4);
  });
  it("leaves out the sets outside the credit range", () => {
    const { schedules } = generateSchedules(
      [ed1, md2],
      { ...rules, credits: { min: 8, max: 8 } },
      everyScheduleIsWorthTheSame,
    );
    expect(names(schedules)).toEqual(["ed1-b+md2-a"]);
  });
  it("keeps only the schedules that have every required course", () => {
    const { schedules } = generateSchedules(
      [ed1, md2],
      { ...rules, required: ["MD2"] },
      everyScheduleIsWorthTheSame,
    );
    expect(names(schedules)).toEqual(["ed1-b+md2-a", "md2-a"]);
  });
  it("counts a schedule that the score turns down, without keeping it", () => {
    const { schedules, found } = generateSchedules(
      [ed1, md2],
      rules,
      (picks) => (picks.length === 2 ? 1 : null),
    );
    expect(names(schedules)).toEqual(["ed1-b+md2-a"]);
    expect(found).toBe(4);
  });
  it("keeps the best ones, best first, and still counts them all", () => {
    const byId = (picks: readonly Section[]) =>
      ["ed1-a", "md2-a", "ed1-b"].indexOf(picks[0].id) + picks.length * 10;
    const { schedules, found } = generateSchedules(
      [ed1, md2],
      { ...rules, keep: 2 },
      byId,
    );
    expect(schedules.map((s) => s.score)).toEqual([22, 12]);
    expect(found).toBe(4);
  });
  it("does not go on from the sections the caller gives up on", () => {
    const { schedules, found, complete } = generateSchedules(
      [ed1, md2],
      { ...rules, worth: (picks) => !picks.some(({ id }) => id === "ed1-b") },
      everyScheduleIsWorthTheSame,
    );
    expect(names(schedules)).toEqual(["ed1-a", "md2-a"]);
    expect({ found, complete }).toEqual({ found: 2, complete: true });
  });
  it("finds nothing when a required course is not offered", () => {
    expect(
      generateSchedules(
        [ed1],
        { ...rules, required: ["MD2"] },
        everyScheduleIsWorthTheSame,
      ),
    ).toEqual({ schedules: [], found: 0, complete: true });
  });
  it("never returns the empty schedule, even with no minimum of credits", () => {
    const { found } = generateSchedules(
      [],
      { ...rules, credits: { min: 0, max: 24 } },
      everyScheduleIsWorthTheSame,
    );
    expect(found).toBe(0);
  });
  it("refuses the same course twice, which could count it twice", () => {
    expect(() => generateSchedules([ed1, ed1], rules, () => 0)).toThrow(
      /only once/,
    );
  });
  it("refuses to keep fewer than one schedule", () => {
    expect(() =>
      generateSchedules([ed1], { ...rules, keep: 0 }, () => 0),
    ).toThrow(RangeError);
  });

  describe("when the time is over", () => {
    // 14 courses that never clash: thousands of sets, were none ruled out early. The
    // "still finishes" tests count on the clock being looked at only after many steps.
    const many = Array.from({ length: 14 }, (_, i) => {
      const slot = section(`c${i}-a`, i % 5, Math.floor(i / 5));
      const hour = 8 + 2 * Math.floor(i / 5);
      const times = {
        starts: `${hour}:00`.padStart(5, "0"),
        ends: `${hour}:55`.padStart(5, "0"),
      };
      const meetings = [{ ...slot.meetings[0], ...times }];
      return course(`C${i}`, 1, { ...slot, meetings });
    });
    const late = (min: number, max: number) =>
      generateSchedules(
        many,
        { ...rules, credits: { min, max } },
        everyScheduleIsWorthTheSame,
        () => true,
      );

    it("still finishes a search that the credit ceiling keeps small", () => {
      expect(late(1, 1)).toMatchObject({ found: 14, complete: true });
    });
    it("still finishes a search that the credit minimum keeps small", () => {
      expect(late(14, 24)).toMatchObject({ found: 1, complete: true });
    });
    it("is never over for a caller that sets no time limit", () => {
      const { found, complete } = generateSchedules(
        many,
        rules,
        everyScheduleIsWorthTheSame,
      );
      // Every set of 4 or more of the 14 courses.
      expect({ found, complete }).toEqual({ found: 15914, complete: true });
    });
  });

  describe("with alternatives", () => {
    // One course elsewhere that counts as both, like Circuitos Digitais at Darcy Ribeiro.
    const both = {
      ...course("ALT", 6, section("alt-a", 2, 0)),
      fulfils: ["ED1", "MD2"],
    };
    it("never puts a course and its equivalent in the same schedule", () => {
      const { schedules, found } = generateSchedules(
        [ed1, md2, both],
        rules,
        everyScheduleIsWorthTheSame,
      );
      expect(names(schedules)).toEqual([
        "alt-a",
        "ed1-a",
        "ed1-b",
        "ed1-b+md2-a",
        "md2-a",
      ]);
      expect(found).toBe(5);
    });
    it("accepts the equivalent where the course is required", () => {
      const { schedules } = generateSchedules(
        [ed1, md2, both],
        { ...rules, required: ["ED1", "MD2"] },
        everyScheduleIsWorthTheSame,
      );
      expect(names(schedules)).toEqual(["alt-a", "ed1-b+md2-a"]);
    });
    it("refuses two alternatives that count as the same course", () => {
      const other = {
        ...course("OTH", 4, section("oth-a", 3, 0)),
        fulfils: ["MD2"],
      };
      const { schedules } = generateSchedules(
        [both, other],
        rules,
        everyScheduleIsWorthTheSame,
      );
      expect(names(schedules)).toEqual(["alt-a", "oth-a"]);
    });
    it("counts the credits of the course actually taken", () => {
      const { schedules } = generateSchedules(
        [ed1, md2, both],
        { ...rules, credits: { min: 6, max: 6 } },
        everyScheduleIsWorthTheSame,
      );
      expect(names(schedules)).toEqual(["alt-a"]);
    });
    it("finds nothing when a required course has no way to be fulfilled", () => {
      expect(
        generateSchedules(
          [md2],
          { ...rules, required: ["ED1"] },
          everyScheduleIsWorthTheSame,
        ),
      ).toEqual({ schedules: [], found: 0, complete: true });
    });
    it("takes any number of optional courses, and up to 31 required ones", () => {
      const many = Array.from({ length: 40 }, (_, i) =>
        course(`C${i}`, 1, ...(i === 0 ? [section("c0-a", 0, 0)] : [])),
      );
      const search = (required: string[]) =>
        generateSchedules(
          many,
          { ...rules, credits: { min: 1, max: 40 }, required },
          everyScheduleIsWorthTheSame,
        );
      expect(names(search([]).schedules)).toEqual(["c0-a"]);
      expect(search(many.slice(0, 31).map((c) => c.code)).found).toBe(0);
      expect(() => search(many.slice(0, 32).map((c) => c.code))).toThrow(
        RangeError,
      );
    });
  });
});
