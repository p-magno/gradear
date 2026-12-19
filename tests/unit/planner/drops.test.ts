import { describe, expect, it } from "vitest";
import { travelMinutes } from "../../../src/adapters/unb/campus";
import { plan } from "../../../src/planner/plan";
import { request } from "./plan.test";

describe("when nothing fits", () => {
  it("says which required course to let go, and how many schedules appear", () => {
    const clash = {
      ...request,
      required: ["ED1", "MD2"],
      candidates: [
        request.candidates[0],
        {
          ...request.candidates[1],
          sections: request.candidates[0].sections.map((s) => ({
            ...s,
            course: "MD2",
          })),
        },
      ],
    };
    const { found, drops } = plan(clash, travelMinutes);
    expect(found).toBe(0);
    expect(drops).toEqual([
      { course: "ED1", found: 2 },
      { course: "MD2", found: 2 },
    ]);
  });
  it("suggests nothing when something fits", () => {
    expect(plan(request, travelMinutes).drops).toEqual([]);
  });
});
