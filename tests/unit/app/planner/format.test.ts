import { describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../../../src/adapters/unb/meeting-time";
import {
  campusName,
  describeDays,
  describeTimes,
  listOf,
  personName,
  plural,
} from "../../../../src/app/planner/format";
import type { Section } from "../../../../src/engine/section";

const section = (times: string): Section => ({
  course: "A",
  id: "01",
  campus: "gama",
  room: null,
  seats: null,
  professors: [],
  ...parseMeetingTimes(times),
});

describe("describeTimes", () => {
  it.each([
    ["35T23", "ter e qui 14:00–15:50"],
    ["35M5 35T1", "ter e qui 12:00–13:50"],
    ["246M12", "seg, qua e sex 08:00–09:50"],
    ["2M12 4T4", "seg 08:00–09:50, qua 16:00–16:55"],
    ["2M1 2M3", "seg 08:00–08:55, seg 10:00–10:55"],
  ])("%s", (times, text) => {
    expect(describeTimes(section(times))).toBe(text);
  });
});

describe("other texts", () => {
  it("lists the days of a whole schedule once", () => {
    expect(describeDays([section("24M1"), section("47T2")])).toBe(
      "seg, qua e sáb",
    );
  });
  it("joins words the Portuguese way", () => {
    expect([listOf([]), listOf(["a"]), listOf(["a", "b"])]).toEqual([
      "",
      "a",
      "a e b",
    ]);
  });
  it("uses the plural and the thousands point", () => {
    expect(plural(1, "grade", "grades")).toBe("1 grade");
    expect(plural(1368, "grade", "grades")).toBe("1.368 grades");
  });
  it("writes people's names without shouting", () => {
    expect(personName("LIA D'ÁVILA DOS SANTOS E SILVA")).toBe(
      "Lia D'Ávila dos Santos e Silva",
    );
  });
  it("says when the campus is unknown", () => {
    expect(campusName("darcy-ribeiro")).toBe("Darcy Ribeiro");
    expect(campusName("unknown")).toBe("campus não informado");
  });
});
