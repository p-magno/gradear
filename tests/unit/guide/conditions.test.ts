import { describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";
import { NO_CONTEXT } from "../../../src/criteria/criteria";
import { factsOf } from "../../../src/criteria/facts";
import {
  CONDITIONS,
  CONDITION_IDS,
  conditionsOf,
  countWith,
  maskFor,
} from "../../../src/guide/conditions";

/** The conditions a week meets, by name. */
function met(...times: string[]) {
  const picks = times.map((text, i) => ({
    course: `C${i}`,
    id: "01",
    campus: "gama",
    professors: [],
    room: null,
    seats: null,
    ...parseMeetingTimes(text),
  }));
  const mask = conditionsOf(factsOf(picks), NO_CONTEXT);
  return CONDITION_IDS.filter((id) => mask & maskFor([id]));
}

describe("conditionsOf", () => {
  it("reads a light week", () => {
    expect(met("24M12", "24M34")).toEqual([
      "freeSaturday",
      "lunchEveryDay",
      "aFreeDay",
      "littleWaiting",
      "neverForOneClass",
      "noMarathon",
      "lunchMostDays",
      "noLongWaiting",
      "freeTuesday",
      "freeThursday",
      "freeFriday",
      "fewerDays",
      "freeAfternoons",
      "noLateThenEarly",
    ]);
  });
  it.each([
    ["34567M12", "freeMonday"],
    ["24567M12", "freeTuesday"],
    ["23567M12", "freeWednesday"],
    ["23467M12", "freeThursday"],
    ["23457M12", "freeFriday"],
  ])("distinguishes the only free weekday in %s", (times, day) => {
    expect(
      met(times).filter((id) => CONDITIONS[id].criterion === "freeDays"),
    ).toEqual(["aFreeDay", day]);
  });
  it("uses the full free-days score independently of Saturday", () => {
    expect(met("237M1")).toContain("fewerDays");
    expect(met("234M1")).not.toContain("fewerDays");
  });
  it("uses the existing shift boundaries, including Saturday", () => {
    expect(met("7M5")).not.toContain("freeMornings");
    expect(met("7T1")).toContain("freeMornings");
    expect(met("7T1")).not.toContain("freeAfternoons");
    expect(met("2T5")).not.toContain("freeAfternoons");
    expect(met("2T6")).toEqual(
      expect.arrayContaining(["freeMornings", "freeAfternoons"]),
    );
  });
  it.each([
    ["2N4 3M1", false],
    ["6T6 7M5", false],
    ["2T5 3M1", true],
    ["2N4 4M1", true],
    ["7N4 2M1", true],
    ["2M1 2N4 3T1", true],
  ])("checks consecutive days for %s", (times, allowed) => {
    expect(met(times).includes("noLateThenEarly")).toBe(allowed);
  });
  it("reads a heavy one", () => {
    // Every weekday, eight hours of waiting, a lonely Saturday and no time for lunch on Monday.
    expect(
      met("2M12345", "2T12", "3M12", "3T45", "4M12", "4T45", "56M12", "7M12"),
    ).toEqual(["lunchMostDays", "noLateThenEarly"]);
  });
  it("has a question and an explanation for each, and no repeated bit", () => {
    expect(new Set(CONDITION_IDS.map((id) => maskFor([id]))).size).toBe(
      CONDITION_IDS.length,
    );
    for (const id of CONDITION_IDS) {
      expect(CONDITIONS[id].label).not.toBe("");
      expect(CONDITIONS[id].detail).not.toBe("");
    }
  });
});

describe("countWith", () => {
  it("counts the schedules that meet every condition asked", () => {
    const [a, b] = CONDITION_IDS;
    const tally = Array.from({ length: 1 << CONDITION_IDS.length }, () => 0);
    tally[0] = 5;
    tally[maskFor([a])] = 3;
    tally[maskFor([a, b])] = 2;
    expect(countWith(tally, 0)).toBe(10);
    expect(countWith(tally, maskFor([a]))).toBe(5);
    expect(countWith(tally, maskFor([b]))).toBe(2);
    expect(countWith(tally, maskFor([a, b]))).toBe(2);
  });
});
