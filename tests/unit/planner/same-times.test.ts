import { describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";
import { NO_CONTEXT } from "../../../src/criteria/criteria";
import type { Section } from "../../../src/engine/section";
import { countWith, maskFor } from "../../../src/guide/conditions";
import { type PlanRequest, plan } from "../../../src/planner/plan";
import { groupSameTimes, twinsOf } from "../../../src/planner/same-times";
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

describe("twinsOf", () => {
  it("finds the other sections at the same times on the same campus", () => {
    expect(twinsOf(a2, [a1, a2, a3, a4])).toEqual([a1]);
    expect(twinsOf(a4, [a1, a2, a3, a4])).toEqual([]);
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
});
