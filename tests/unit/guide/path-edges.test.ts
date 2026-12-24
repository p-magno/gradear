import { describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";
import type { Section } from "../../../src/engine/section";
import {
  choicesOf,
  hourLabel,
  requiredAfter,
  restrict,
  splitCourses,
  timeLabel,
  weekEnd,
} from "../../../src/guide/path";

const section = (course: string, id: string, times: string): Section => ({
  course,
  id,
  campus: "gama",
  professors: [],
  room: null,
  seats: null,
  ...parseMeetingTimes(times),
});
const a1 = section("A", "01", "24M12");
const a2 = section("A", "02", "35M12");

describe("alternatives of a course", () => {
  const candidates = [
    { code: "OLD", credits: 4, sections: [a1], fulfils: ["NEW"] },
    { code: "ALT", credits: 4, sections: [a2], fulfils: ["NEW"] },
  ];

  it("stay when the student only said they go without one of them", () => {
    expect(
      restrict(candidates, [{ course: "OLD", ids: [] }]).map((c) => c.code),
    ).toEqual(["ALT"]);
  });

  it("require what the picked one counts for", () => {
    expect(
      requiredAfter(
        [],
        [{ course: "ALT", ids: ["02"] }],
        [
          { code: "OTHER", credits: 4, sections: [], fulfils: ["ELSE"] },
          ...candidates,
        ],
      ),
    ).toEqual(["NEW"]);
  });

  it("require the course itself when it is no longer a candidate", () => {
    expect(requiredAfter([], [{ course: "GONE", ids: ["01"] }], [])).toEqual([
      "GONE",
    ]);
  });
});

describe("saying the time", () => {
  it("keeps the minutes that are not zero", () => {
    expect(hourLabel("14:55")).toBe("14h55");
  });

  it("separates two different starting hours", () => {
    expect(timeLabel([section("A", "01", "2M12 4T23")])).toBe(
      "seg 8h, qua 14h",
    );
  });
});

describe("the choices of a question", () => {
  const sections = ["2M12", "3M12", "4M12", "5M12", "6M12", "2T23"].map(
    (times, i) => section("A", String(i), times),
  );
  const timed = sections.map((one) => ({ sections: [one], left: 2 }));

  it("gives 'without' no letter and no time", () => {
    const choices = choicesOf({
      course: "A",
      options: [...timed.slice(0, 2), { sections: [], left: 3 }],
    });
    expect(choices.map((choice) => choice.letter)).toEqual(["A", "B", ""]);
    expect(choices[2]).toMatchObject({ without: true, sections: [] });
  });

  it("draws the times of all the options joined as others", () => {
    const choices = choicesOf({ course: "A", options: timed });
    expect(choices[4].sections).toEqual(sections.slice(4));
  });
});

describe("the other courses on the week", () => {
  const b1 = section("B", "01", "24T23");
  const c1 = section("C", "01", "35T23");
  const c2 = section("C", "02", "35N12");
  const candidates = [
    { code: "A", credits: 4, sections: [a1] },
    { code: "B", credits: 4, sections: [b1] },
    { code: "C", credits: 4, sections: [c1, c2] },
    { code: "D", credits: 4, sections: [section("D", "01", "6M12")] },
  ];

  it("fixes only the ones with a single time left", () => {
    const counts = {
      left: 10,
      sections: { "A-01": 10, "B-01": 10, "C-01": 5, "C-02": 5 },
    };
    expect(splitCourses(candidates, counts, "A")).toEqual({
      fixed: [b1],
      open: [c1, c2],
    });
  });

  it("does not fix a course that may still be left out", () => {
    const counts = { left: 10, sections: { "B-01": 4 } };
    expect(splitCourses(candidates, counts, "A")).toEqual({
      fixed: [],
      open: [b1],
    });
  });
});

describe("how far down the week is drawn", () => {
  const meeting = (starts: string, ends: string) =>
    weekEnd([{ meetings: [{ day: 0, starts, ends }] } as unknown as Section]);

  it("goes to the next whole hour after an afternoon class ends", () => {
    expect(meeting("16:00", "18:50")).toBe(19 * 60);
    expect(meeting("16:00", "19:40")).toBe(20 * 60);
  });

  it("goes to 22h30 for a class that starts at 18h", () => {
    expect(meeting("18:00", "19:40")).toBe(22 * 60 + 30);
  });
});
