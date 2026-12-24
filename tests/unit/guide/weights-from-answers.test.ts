import { describe, expect, it } from "vitest";
import { maskOf } from "../../../src/guide/answers";
import { CONDITIONS, type ConditionId } from "../../../src/guide/conditions";
import { nextQuestion } from "../../../src/guide/next-question";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";

describe("the answers as a filter", () => {
  const [first] = Object.keys(CONDITIONS) as ConditionId[];

  it("asks for a condition once, however many times it was answered", () => {
    expect(maskOf([first, first])).toBe(maskOf([first]));
    expect(maskOf([first])).not.toBe(maskOf([]));
  });
});

describe("the next question", () => {
  const course = (code: string) => ({
    code,
    credits: 4,
    sections: ["24M12", "35M12"].map((times, i) => ({
      course: code,
      id: String(i),
      campus: "gama",
      professors: [],
      room: null,
      seats: null,
      ...parseMeetingTimes(times),
    })),
  });

  it("keeps the course that splits best when a worse one comes after", () => {
    const question = nextQuestion([course("EVEN"), course("LOPSIDED")], {
      left: 100,
      sections: {
        "EVEN-0": 50,
        "EVEN-1": 50,
        "LOPSIDED-0": 90,
        "LOPSIDED-1": 10,
      },
    });
    expect(question?.course).toBe("EVEN");
  });
});
