import { describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";
import { NO_CONTEXT } from "../../../src/criteria/criteria";
import type { Section } from "../../../src/engine/section";
import { backupsFor } from "../../../src/planner/backups";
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
const a3 = section("A", "03", "35M12");
const b1 = section("B", "01", "35M12");
const request: PlanRequest = {
  candidates: [
    { code: "A", credits: 4, sections: [a1, a2, a3] },
    { code: "B", credits: 4, sections: [b1] },
  ],
  credits: { min: 1, max: 24 },
  required: [],
  keep: 1,
  weights: weightsFromPoints({ noWeekend: 1 }),
  context: NO_CONTEXT,
};

describe("backupsFor", () => {
  it("finds, for each section, the best one to take if it fills up", () => {
    const backups = backupsFor([a1, b1], request, () => 0);
    expect(backups).toEqual([
      // A3 clashes with B1, so only the Saturday one is left.
      { section: a1, backup: a2, score: 0 },
      { section: b1, backup: null, score: null },
    ]);
  });
  it("works with the copies that come back from the worker", () => {
    const [first] = backupsFor(structuredClone([a1, b1]), request, () => 0);
    expect(first.backup).toEqual(a2);
  });
  it("prefers the one that keeps the higher score", () => {
    const alone = { ...request, candidates: [request.candidates[0]] };
    expect(backupsFor([a1], alone, () => 0)[0]).toEqual({
      section: a1,
      backup: a3,
      score: 100,
    });
  });
  it("takes the same times first, and a section with a seat before a full one", () => {
    const twin = section("A", "04", "24M12");
    const full = { ...twin, id: "05", seats: { offered: 40, taken: 40 } };
    const free = { ...a3, seats: { offered: 40, taken: 1 } };
    const candidates = [
      { code: "A", credits: 4, sections: [a1, full, free, twin] },
    ];
    const one = (sections: Section[]) =>
      backupsFor(
        [a1],
        { ...request, candidates: [{ ...candidates[0], sections }] },
        () => 0,
      )[0].backup?.id;
    expect(one([a1, full, free, twin])).toBe("03");
    expect(one([a1, full, twin])).toBe("04");
    expect(one([a1, full])).toBe("05");
  });
});
