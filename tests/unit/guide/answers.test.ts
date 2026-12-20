import { describe, expect, it } from "vitest";
import {
  applyAnswers,
  changedCriteria,
  maskOf,
} from "../../../src/guide/answers";
import { NO_CHOICES } from "../../../src/app/planner/choices";

const base = NO_CHOICES.tiers;

describe("applyAnswers", () => {
  it("puts what the student wants at S and never lowers anything", () => {
    const tiers = applyAnswers(base, ["littleWaiting"], []);
    expect(tiers.fewGaps).toBe("S");
    expect(tiers.noWeekend).toBe(base.noWeekend);
  });
  it("lifts what ruins the week to at least A, and leaves S alone", () => {
    const tiers = applyAnswers(base, [], ["noMarathon", "noLongWaiting"]);
    expect(tiers.shortRuns).toBe("A");
    expect(tiers.fewGaps).toBe("A");
    const high = applyAnswers({ ...base, shortRuns: "S" }, [], ["noMarathon"]);
    expect(high.shortRuns).toBe("S");
  });
  it("starts again from the base every time", () => {
    const once = applyAnswers(base, ["freeSaturday"], []);
    const again = applyAnswers(base, [], []);
    expect(once.noWeekend).toBe("S");
    expect(again).toEqual(base);
  });
});

describe("changedCriteria", () => {
  it("lists only the criteria whose tier moved", () => {
    const next = applyAnswers(base, ["littleWaiting"], ["noMarathon"]);
    expect(changedCriteria(base, next).sort()).toEqual(
      ["fewGaps", "shortRuns"].sort(),
    );
  });
});

describe("maskOf", () => {
  it("is the same as the bits of the conditions", () => {
    expect(maskOf([])).toBe(0);
    expect(maskOf(["freeSaturday", "freeSaturday"])).toBe(
      maskOf(["freeSaturday"]),
    );
  });
});
