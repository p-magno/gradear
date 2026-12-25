import { describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";
import { NO_CONTEXT } from "../../../src/criteria/criteria";
import type { Section } from "../../../src/engine/section";
import { chosenSchedule } from "../../../src/planner/chosen";
import type { PlanRequest } from "../../../src/planner/plan";
import { weightsFromPoints } from "../../../src/scoring/weights";

function section(course: string, id: string, times: string): Section {
  return {
    course,
    id,
    campus: "gama",
    professors: [],
    room: null,
    seats: null,
    ...parseMeetingTimes(times),
  };
}
const a1 = section("A", "01", "24M12");
const a2 = section("A", "02", "7M12");
const b1 = section("B", "01", "24M12");
const b2 = section("B", "02", "35M12");
const request: PlanRequest = {
  candidates: [
    { code: "A", credits: 4, sections: [a1, a2] },
    { code: "B", credits: 4, sections: [b1, b2] },
  ],
  credits: { min: 1, max: 24 },
  required: ["A"],
  keep: 1,
  weights: weightsFromPoints({ noWeekend: 1 }),
  context: NO_CONTEXT,
};
const open = (key: string, other: Partial<PlanRequest> = {}) =>
  chosenSchedule(key, { ...request, ...other }, () => 0);

describe("chosenSchedule", () => {
  it("opens a schedule that the search did not keep", () => {
    expect(open("A-02+B-02")).toMatchObject({ picks: [a2, b2], score: 0 });
    expect(open("A-01")?.score).toBe(100);
  });
  it.each([
    ["a section that is not offered", "A-09+B-02"],
    ["one unknown name beside a good one", "A-02+Z-01"],
    ["sections that clash", "A-01+B-01"],
    ["the same course twice", "A-01+A-02"],
    ["a required course missing", "B-02"],
    ["nothing", ""],
  ])("refuses %s", (_, key) => {
    expect(open(key)).toBeNull();
  });
  it("refuses too many credits, and two ways to fulfil the same course", () => {
    expect(open("A-01+B-02", { credits: { min: 1, max: 6 } })).toBeNull();
    const [a, b] = request.candidates;
    const candidates = [a, { ...b, fulfils: ["A"] }];
    expect(open("A-01+B-02", { candidates })).toBeNull();
    expect(open("B-02", { candidates })?.picks).toEqual([b2]);
  });
  it("opens a section that counts for two required courses, and refuses it beside either", () => {
    const [a, b] = request.candidates;
    const both = {
      code: "Y",
      credits: 4,
      sections: [section("Y", "01", "46T12")],
      fulfils: ["A", "B"],
    };
    const candidates = [a, b, both];
    const required = ["A", "B"];
    expect(open("Y-01", { candidates, required })?.picks).toHaveLength(1);
    expect(open("Y-01+A-01", { candidates, required })).toBeNull();
    expect(open("A-01", { candidates, required })).toBeNull();
  });
});
