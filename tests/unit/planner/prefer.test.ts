import { describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";
import { travelMinutes } from "../../../src/adapters/unb/campus";
import { NO_CONTEXT } from "../../../src/criteria/criteria";
import type { Section } from "../../../src/engine/section";
import { type PlanRequest, plan } from "../../../src/planner/plan";
import { preferredSections } from "../../../src/planner/prefer";
import { weightsFromTiers } from "../../../src/scoring/weights";
import { fromHash, toHash, NO_CHOICES } from "../../../src/app/planner/choices";

const section = (id: string, time: string, professor?: string): Section => ({
  course: "MAT0025",
  id,
  campus: "gama",
  room: null,
  seats: null,
  professors: professor ? [professor] : [],
  ...parseMeetingTimes(time),
});

const ratings = new Map([
  ["ANA", { value: 0.9, reviews: 6 }],
  ["BIA", { value: 0.5, reviews: 4 }],
]);
const candidates = [
  {
    code: "MAT0025",
    credits: 4,
    sections: [
      section("01", "24M12", "CAIO"),
      section("02", "35M12", "BIA"),
      section("03", "35M12", "ANA"),
    ],
  },
];
const request: PlanRequest = {
  candidates,
  credits: { min: 1, max: 32 },
  required: ["MAT0025"],
  keep: 10,
  weights: weightsFromTiers({ noWeekend: "A", professorRating: "B" }),
  context: { ...NO_CONTEXT, ratings },
};

describe("preferred professors", () => {
  it("names the sections rated at least as asked, never the unrated ones", () => {
    expect(
      preferredSections(candidates, ratings, { MAT0025: 80 }),
    ).toHaveLength(1);
    expect(preferredSections(candidates, ratings, {})).toEqual([]);
  });

  it("puts them first without cutting a schedule or changing its score", () => {
    const before = plan(request, travelMinutes);
    const after = plan(
      {
        ...request,
        preferred: preferredSections(candidates, ratings, { MAT0025: 80 }),
      },
      travelMinutes,
    );
    expect(after.found).toBe(before.found);
    expect(after.schedules).toHaveLength(before.schedules.length);
    // The preferred one stands for the two sections at its time.
    expect(after.schedules[0].picks[0].id).toBe("03");
    expect(after.schedules.map((s) => s.score).sort()).toEqual(
      before.schedules.map((s) => s.score).sort(),
    );
  });

  it("travels in the address with the other choices", () => {
    const hash = toHash({ ...NO_CHOICES, prefer: { MAT0025: 80 } });
    expect(hash).toBe("#n=MAT0025-80");
    expect(fromHash(hash).prefer).toEqual({ MAT0025: 80 });
    expect(fromHash("#n=x-9,MAT0025-abc").prefer).toEqual({});
  });
});
