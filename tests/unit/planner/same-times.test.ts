import { describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";
import { NO_CONTEXT } from "../../../src/criteria/criteria";
import type { Section } from "../../../src/engine/section";
import { countWith, maskFor } from "../../../src/guide/conditions";
import { type PlanRequest, plan } from "../../../src/planner/plan";
import {
  groupSameTimes,
  twinsOf,
  withSections,
} from "../../../src/planner/same-times";
import { weightsFromPoints } from "../../../src/scoring/weights";

function section(
  course: string,
  id: string,
  times: string,
  other: Partial<Section> = {},
): Section {
  return {
    course,
    id,
    campus: "gama",
    professors: [],
    room: null,
    seats: null,
    ...parseMeetingTimes(times),
    ...other,
  };
}
const full = { seats: { offered: 40, taken: 40 } };
const empty = { seats: { offered: 40, taken: 0 } };
const a1 = section("A", "01", "24M12", full);
const a2 = section("A", "02", "24M12", empty);
const a3 = section("A", "03", "24M12", { ...empty, campus: "darcy-ribeiro" });
const a4 = section("A", "04", "7M12", empty);
const b1 = section("B", "01", "35T23");
const request: PlanRequest = {
  candidates: [
    { code: "A", credits: 4, sections: [a1, a2, a4] },
    { code: "B", credits: 4, sections: [b1] },
  ],
  credits: { min: 8, max: 24 },
  required: [],
  keep: 10,
  weights: weightsFromPoints({ noWeekend: 2, seatsLeft: 1 }),
  context: NO_CONTEXT,
};

describe("groupSameTimes", () => {
  it("keeps the best section of each time and campus, and how many it stands for", () => {
    const [{ sections }] = groupSameTimes(
      [{ code: "A", credits: 4, sections: [a1, a2, a3, a4] }],
      request,
    );
    expect(sections.map(({ id, ways }) => [id, ways])).toEqual([
      ["02", 2],
      ["03", 1],
      ["04", 1],
    ]);
  });
});

describe("the order of the sections of a course", () => {
  const grouped = (...sections: Section[]) =>
    groupSameTimes(
      [{ code: "A", credits: 4, sections }],
      request,
    )[0].sections.map((s) => s.id);

  it("puts the best one first, however the university lists them", () => {
    const saturdayFull = section("A", "05", "7T12", full);
    expect(grouped(saturdayFull, a4, a1)).toEqual(["01", "04", "05"]);
  });
  it("lets a worse section at the same times never replace a better one", () => {
    expect(grouped(a2, a1)).toEqual(["02"]);
  });
});

describe("twinsOf", () => {
  it("never takes a section of another course for a twin", () => {
    expect(twinsOf(a1, [a1, b1, section("B", "02", "24M12")])).toEqual([]);
  });
  it("tells apart timetables whose days merely look alike", () => {
    const one = section("A", "01", "2M1 3M124");
    const other = section("A", "02", "2M124 3M1");
    expect(twinsOf(one, [one, other])).toEqual([]);
  });
  it("finds the other sections at the same times on the same campus", () => {
    expect(twinsOf(a2, [a1, a2, a3, a4])).toEqual([a1]);
    expect(twinsOf(a4, [a1, a2, a3, a4])).toEqual([]);
  });
});

describe("withSections", () => {
  const offered = [a1, a2, a3, a4, b1];
  it("gives back the sections that an address names", () => {
    expect(withSections([a2, b1], new Set(["A-01", "B-01"]), offered)).toEqual([
      a1,
      b1,
    ]);
  });
  it("refuses another timetable, and one with more or fewer courses", () => {
    expect(
      withSections([a2, b1], new Set(["A-04", "B-01"]), offered),
    ).toBeNull();
    expect(withSections([a2, b1], new Set(["A-02"]), offered)).toBeNull();
    expect(withSections([a2], new Set(["A-02", "B-01"]), offered)).toBeNull();
  });
});

describe("plan, with sections at the same times", () => {
  it("shows each timetable once and still counts every schedule", () => {
    const { found, schedules, complete } = plan(request, () => 0);
    expect(found).toBe(3);
    expect(complete).toBe(true);
    expect(
      schedules.map(({ picks }) => picks.map((p) => p.id).join("+")),
    ).toEqual(["02+01", "04+01"]);
  });
  it("counts them in the funnel and in the questions too", () => {
    const { guide } = plan({ ...request, guide: { must: 0 } }, () => 0);
    expect(countWith(guide!.tally, 0)).toBe(3);
    expect(countWith(guide!.tally, maskFor(["freeSaturday"]))).toBe(2);
    expect(guide!.left).toBe(3);
    expect(guide!.sections).toEqual({
      "A-01": 1,
      "A-02": 1,
      "A-04": 1,
      "B-01": 3,
    });
  });
  it("stops when the time is over, and says so", () => {
    let asked = 0;
    const heavy = {
      ...request,
      credits: { min: 4, max: 99 },
      candidates: Array.from({ length: 5 }, (_, c) => ({
        code: `C${c}`,
        credits: 4,
        sections: ["2", "3", "4", "5", "6", "7"].flatMap((day) =>
          ["M12", "M34", "T23", "T45", "N12"].map((block) =>
            section(`C${c}`, day + block, day + block),
          ),
        ),
      })),
    };
    const { complete, found, schedules } = plan(
      heavy,
      () => 0,
      () => (asked += 1) > 3,
    );
    expect(complete).toBe(false);
    expect(found).toBeGreaterThan(0);
    expect(schedules).toHaveLength(10);
  });
  it("never says that nothing fits when it had no time to look", () => {
    const clash = section("B", "01", "24M12");
    const impossible = {
      ...request,
      credits: { min: 4, max: 99 },
      required: ["A", "B"],
      candidates: [
        { code: "A", credits: 4, sections: [a1] },
        { code: "B", credits: 4, sections: [clash] },
      ],
    };
    expect(plan(impossible, () => 0).drops).not.toEqual([]);
    const { candidates } = impossible;
    const many = Array.from({ length: 14 }, (_, c) => ({
      code: `C${c}`,
      credits: 1,
      sections: [section(`C${c}`, "01", `${3 + (c % 5)}N${1 + (c % 3)}`)],
    }));
    const late = plan(
      { ...impossible, candidates: [...many, ...candidates] },
      () => 0,
      () => true,
    );
    expect(late).toMatchObject({ complete: false, found: 0, drops: [] });
  });
});

describe("same times in other periods", () => {
  const whole = section("A", "01", "24M12");
  const partial = section("A", "02", "24M12", {
    period: { start: "2027-03-15", end: "2027-05-11" },
  });
  it("does not take a part-term section as a twin of a whole-term one", () => {
    expect(twinsOf(whole, [whole, partial])).toEqual([]);
  });
  it("keeps them apart when grouping", () => {
    const [grouped] = groupSameTimes(
      [{ code: "A", credits: 4, sections: [whole, partial] }],
      {
        context: NO_CONTEXT,
        weights: weightsFromPoints({}),
      },
    );
    expect(grouped.sections).toHaveLength(2);
  });
});
