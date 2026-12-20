import { describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";
import type { Section } from "../../../src/engine/section";
import { nextQuestion } from "../../../src/guide/next-question";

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
const a2 = section("A", "02", "35M12");
const b1 = section("B", "01", "24T23");
const b2 = section("B", "02", "35T23");
const b3 = section("B", "03", "35T23");
const candidates = [
  { code: "A", credits: 4, sections: [a1, a2] },
  { code: "B", credits: 4, sections: [b1, b2, b3] },
];

describe("nextQuestion", () => {
  it("asks about the course that splits what is left most evenly", () => {
    const question = nextQuestion(candidates, {
      left: 100,
      sections: { "A-01": 90, "A-02": 10, "B-01": 50, "B-02": 30, "B-03": 20 },
    });
    expect(question).toEqual({
      course: "B",
      options: [
        { sections: [b1], left: 50 },
        { sections: [b2, b3], left: 50 },
      ],
    });
  });
  it("shows first the option that keeps more schedules", () => {
    const question = nextQuestion(candidates, {
      left: 10,
      sections: { "A-01": 4, "A-02": 6, "B-01": 10 },
    });
    expect(question?.options.map(({ left }) => left)).toEqual([6, 4]);
  });
  it("offers to leave out a course that some of the schedules do not have", () => {
    const question = nextQuestion([candidates[0]], {
      left: 10,
      sections: { "A-01": 4 },
    });
    expect(question?.options).toEqual([
      { sections: [], left: 6 },
      { sections: [a1], left: 4 },
    ]);
  });
  it("has nothing to ask when every schedule has the same times", () => {
    expect(
      nextQuestion(candidates, {
        left: 2,
        sections: { "A-01": 2, "B-02": 1, "B-03": 1 },
      }),
    ).toBeNull();
    expect(nextQuestion(candidates, { left: 0, sections: {} })).toBeNull();
  });
});
