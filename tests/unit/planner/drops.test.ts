import { describe, expect, it } from "vitest";
import { travelMinutes } from "../../../src/adapters/unb/campus";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";
import { plan } from "../../../src/planner/plan";
import { request } from "./plan.test";

const [ed1] = request.candidates;
const everyMorning = {
  code: "MD2",
  credits: 4,
  sections: [
    {
      ...ed1.sections[0],
      course: "MD2",
      ...parseMeetingTimes("7M1234 24M34"),
    },
  ],
};

describe("when nothing fits", () => {
  it("says which required course to let go, the best option first", () => {
    const clash = {
      ...request,
      credits: { min: 1, max: 24 },
      required: ["ED1", "MD2"],
      candidates: [ed1, everyMorning],
    };
    const { found, drops } = plan(clash, travelMinutes);
    expect(found).toBe(0);
    expect(drops).toEqual([
      { courses: ["MD2"], found: 2, complete: true },
      { courses: ["ED1"], found: 1, complete: true },
    ]);
  });
  it("suggests nothing when something fits", () => {
    expect(plan(request, travelMinutes).drops).toEqual([]);
  });
});
