import { afterEach, describe, expect, it, vi } from "vitest";
import type { Plan, PlanRequest } from "../../../src/planner/plan";
import { NO_CONTEXT } from "../../../src/criteria/criteria";
import { weightsFromPoints } from "../../../src/scoring/weights";

/** One Course a day, each with six sections at different times: 7^5 schedules. */
const request: PlanRequest = {
  candidates: Array.from({ length: 5 }, (_, day) => ({
    code: `C${day}`,
    credits: 2,
    sections: Array.from({ length: 6 }, (_, block) => ({
      course: `C${day}`,
      id: `${block}`,
      campus: "gama",
      professors: [],
      room: null,
      seats: null,
      meetings: [],
      week: [0, 0, 0, 0, 0, 0].map((_, i) =>
        i === day ? 1 << block : 0,
      ) as unknown as PlanRequest["context"]["avoid"],
    })),
  })),
  credits: { min: 2, max: 24 },
  required: [],
  keep: 5,
  weights: weightsFromPoints({}),
  context: NO_CONTEXT,
};

/** Loads the worker's script with a stand-in for its global scope, and sends it one request. */
async function answer(data: PlanRequest): Promise<Plan> {
  const scope = {
    onmessage: vi.fn<(event: { data: PlanRequest }) => void>(),
    postMessage: vi.fn<(plan: Plan) => void>(),
  };
  vi.stubGlobal("self", scope);
  vi.resetModules();
  await import("../../../src/planner/plan.worker");
  scope.onmessage({ data });
  return scope.postMessage.mock.calls[0][0];
}

describe("the search in its worker", () => {
  afterEach(() => {
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
  });

  it("answers a request with the whole plan", async () => {
    vi.spyOn(performance, "now").mockReturnValue(0);
    const { found, complete, schedules } = await answer(request);
    expect({ found, complete }).toEqual({ found: 16806, complete: true });
    expect(schedules).toHaveLength(5);
  });

  it.each([
    [2_400, true],
    [2_600, false],
  ])(
    "after %i ms of a long search, says it saw everything: %s",
    async (elapsed, complete) => {
      vi.spyOn(performance, "now")
        .mockReturnValue(10_000 + elapsed)
        .mockReturnValueOnce(10_000);
      expect((await answer(request)).complete).toBe(complete);
    },
  );
});
