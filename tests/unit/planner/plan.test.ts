import { describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";
import { NO_CONTEXT } from "../../../src/criteria/criteria";
import type { Section } from "../../../src/engine/section";
import { type PlanRequest, plan } from "../../../src/planner/plan";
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
export const request: PlanRequest = {
  candidates: [
    {
      code: "ED1",
      credits: 4,
      sections: [section("ED1", "01", "7M1234"), section("ED1", "02", "24M34")],
    },
    { code: "MD2", credits: 4, sections: [section("MD2", "01", "35T45")] },
  ],
  credits: { min: 8, max: 24 },
  required: [],
  keep: 5,
  weights: weightsFromPoints({ noWeekend: 3, freeLunch: 1 }),
  context: NO_CONTEXT,
};

describe("plan", () => {
  it("returns the best schedules first, each with its breakdown", () => {
    const { schedules, found } = plan(request, () => 0);
    expect(found).toBe(2);
    expect(
      schedules.map(({ picks, score }) => [picks.map((s) => s.id), score]),
    ).toEqual([
      [["02", "01"], 100],
      [["01", "01"], 25],
    ]);
    expect(schedules[1].parts.map(({ id, points }) => [id, points])).toEqual([
      ["noWeekend", 0],
      ["freeLunch", 25],
    ]);
  });
  it("takes a request that survives the trip to a worker", () => {
    expect(plan(structuredClone(request), () => 0)).toEqual(
      plan(request, () => 0),
    );
  });
});
