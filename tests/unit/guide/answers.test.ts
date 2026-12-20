import { describe, expect, it } from "vitest";
import {
  applyAnswers,
  baseOf,
  changedCriteria,
  maskOf,
  toggleAnswer,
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

describe("baseOf", () => {
  const before = NO_CHOICES.tiers;
  it("goes back to the priorities from before the answers", () => {
    for (const now of [
      before,
      applyAnswers(before, ["aFreeDay"], []),
      applyAnswers(before, ["aFreeDay"], ["noMarathon"]),
    ]) {
      expect(baseOf(before, now, ["aFreeDay"], ["noMarathon"])).toBe(before);
    }
  });
  it("keeps what the student moved by hand after the path", () => {
    const mine = {
      ...applyAnswers(before, ["aFreeDay"], []),
      seatsLeft: "S" as const,
    };
    expect(baseOf(before, mine, ["aFreeDay"], [])).toBe(mine);
    expect(baseOf(null, mine, [], [])).toBe(mine);
  });
});

it("switches weekdays without spending another priority or changing weights", () => {
  const any = ["freeSaturday", "aFreeDay"] as const;
  const friday = toggleAnswer(any, "freeFriday");
  expect(friday).toEqual(["freeSaturday", "freeFriday"]);
  expect(applyAnswers(base, friday, [])).toEqual(applyAnswers(base, any, []));
  const monday = toggleAnswer(friday, "freeMonday");
  expect(toggleAnswer(monday, "aFreeDay")).toEqual(any);
  expect(toggleAnswer(monday, "freeMonday")).toEqual(["freeSaturday"]);
});

it("leaves priorities alone for filters without a scoring preference", () => {
  expect(
    applyAnswers(base, ["freeMornings", "fewerDays"], ["noLateThenEarly"]),
  ).toEqual(base);
  expect(
    applyAnswers(base, ["freeAfternoons", "freeFriday"], ["neverForOneClass"]),
  ).toEqual(applyAnswers(base, ["freeFriday"], ["neverForOneClass"]));
  expect(toggleAnswer(["freeFriday"], "fewerDays")).toEqual([
    "freeFriday",
    "fewerDays",
  ]);
});
