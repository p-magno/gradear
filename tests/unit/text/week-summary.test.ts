import { describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";
import type { Section } from "../../../src/engine/section";
import {
  describeFreeDays,
  describeWait,
  miniWeek,
  waitMinutes,
} from "../../../src/text/week-summary";

function section(course: string, code: string): Section {
  return {
    course,
    id: "01",
    campus: "gama",
    professors: [],
    room: null,
    seats: null,
    ...parseMeetingTimes(code),
  };
}

describe("waitMinutes", () => {
  it("adds the gaps between classes of the same day", () => {
    // Tuesday 8:00-9:50 and 12:55-13:50, Wednesday 10:00-10:55 alone.
    const picks = [
      section("A", "2M12"),
      section("B", "3M3"),
      section("C", "2T1"),
    ];
    expect(waitMinutes(picks)).toBe(185);
  });
  it("does not count the time from one day to the next", () => {
    expect(waitMinutes([section("A", "2M1"), section("B", "3T1")])).toBe(0);
  });
  it("is zero with no gap", () => {
    expect(waitMinutes([section("A", "2M12")])).toBe(0);
  });
});

describe("describeWait", () => {
  it.each([
    [0, "sem espera"],
    [45, "45 min de espera"],
    [120, "2h de espera"],
    [260, "4h20 de espera"],
    [185, "3h05 de espera"],
  ])("%i minutes -> %s", (total, text) => {
    expect(describeWait(total)).toBe(text);
  });
});

describe("describeFreeDays", () => {
  it("names the days without class", () => {
    expect(describeFreeDays([section("A", "357M12")])).toBe(
      "Seg, Qua e Sex livres",
    );
    expect(describeFreeDays([section("A", "2345M12")])).toBe(
      "Sex e Sáb livres",
    );
    expect(describeFreeDays([section("A", "23456M12")])).toBe("Sáb livre");
    expect(describeFreeDays([section("A", "234567M12")])).toBe("sem dia livre");
  });
});

describe("miniWeek", () => {
  it("puts each class in the two-hour band where it starts", () => {
    const { bands } = miniWeek([section("A", "2M12"), section("B", "2T2")]);
    expect(bands).toHaveLength(5);
    expect(bands[0][0]).toBe("A");
    expect(bands[3][0]).toBe("B");
    expect(bands[1][0]).toBeNull();
  });
  it("adds the night band for one class among the day ones", () => {
    const { bands } = miniWeek([section("A", "2M1"), section("B", "3N1")]);
    expect(bands).toHaveLength(6);
    expect(bands[5][1]).toBe("B");
  });
  it("shows a class that starts at 18h in the night band", () => {
    const { bands } = miniWeek([section("A", "2T6")]);
    expect(bands).toHaveLength(6);
    expect(bands[5][0]).toBe("A");
  });
  it("adds the night band for a section that also meets by day", () => {
    expect(miniWeek([section("A", "2M1 3N1")]).bands).toHaveLength(6);
  });
  it("adds a band for the night only when there is a class in it", () => {
    expect(miniWeek([section("A", "2N12")]).bands).toHaveLength(6);
    expect(miniWeek([section("A", "2M12")]).bands).toHaveLength(5);
  });
});
