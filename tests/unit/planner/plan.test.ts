import { describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";
import { NO_CONTEXT } from "../../../src/criteria/criteria";
import type { Section } from "../../../src/engine/section";
import { countWith, maskFor } from "../../../src/guide/conditions";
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

  describe("when nothing fits", () => {
    const only = (course: string, times: string) => ({
      code: course,
      credits: 4,
      sections: [section(course, "01", times)],
    });
    const drops = (candidates: PlanRequest["candidates"]) =>
      plan(
        {
          ...request,
          candidates,
          credits: { min: 4, max: 24 },
          required: candidates.map((c) => c.code),
        },
        () => 0,
      ).drops;

    it("offers first the course whose release opens the most schedules", () => {
      // B clashes with both sections of C, so only one of the two can go.
      const c = {
        ...only("C", "2M12"),
        sections: [section("C", "01", "2M12"), section("C", "02", "2M12 4M1")],
      };
      // Without B there are two schedules, without C only one.
      expect(drops([only("A", "3M12"), c, only("B", "2M12")])).toEqual([
        { courses: ["B"], found: 2, complete: true },
        { courses: ["C"], found: 1, complete: true },
      ]);
    });
    it("suggests no course to let go when something fits", () => {
      expect(drops([only("A", "2M12"), only("B", "3M12")])).toEqual([]);
    });
    it("leaves out a course whose release would not help", () => {
      expect(
        drops([only("A", "2M12"), only("B", "2M12"), only("C", "3M12")]),
      ).toEqual([
        { courses: ["A"], found: 1, complete: true },
        { courses: ["B"], found: 1, complete: true },
      ]);
    });
  });

  describe("with the guide", () => {
    it("counts any free weekday separately from Friday, including parallel sections", () => {
      const sections = ["2345M12", "2345M12", "3456M12", "23456M12"].map(
        (times, i) => section("ED1", String(i), times),
      );
      const { guide, found } = plan(
        {
          ...request,
          candidates: [{ code: "ED1", credits: 8, sections }],
          required: ["ED1"],
          guide: { must: maskFor(["freeFriday"]) },
        },
        () => 0,
      );
      expect(found).toBe(4);
      expect(guide!.left).toBe(2);
      expect(countWith(guide!.tally, maskFor(["aFreeDay"]))).toBe(3);
      expect(
        countWith(guide!.tally, maskFor(["freeMonday", "freeSaturday"])),
      ).toBe(1);
      expect(countWith(guide!.tally, maskFor(["freeTuesday"]))).toBe(0);
    });

    it("counts every combination of answers in one search", () => {
      const { guide, found } = plan(
        { ...request, guide: { must: 0 } },
        () => 0,
      );
      expect(found).toBe(2);
      expect(countWith(guide!.tally, 0)).toBe(2);
      expect(countWith(guide!.tally, maskFor(["freeSaturday"]))).toBe(1);
      expect(guide!.left).toBe(2);
      expect(guide!.sections).toEqual({
        "ED1-01": 1,
        "ED1-02": 1,
        "MD2-01": 2,
      });
    });
    it("keeps only what meets the answers, and still counts the rest", () => {
      const { guide, found, schedules } = plan(
        { ...request, guide: { must: maskFor(["freeSaturday"]) } },
        () => 0,
      );
      expect(found).toBe(2);
      expect(guide!.left).toBe(1);
      expect(guide!.sections).toEqual({ "ED1-02": 1, "MD2-01": 1 });
      expect(schedules).toHaveLength(1);
    });
    it("leaves the plan as it was when nobody asks for it", () => {
      expect(plan(request, () => 0)).not.toHaveProperty("guide");
    });
  });
});
