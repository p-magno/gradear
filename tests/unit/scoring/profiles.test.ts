import { describe, expect, it } from "vitest";
import { QUESTIONS, quizResult } from "../../../src/scoring/profiles";
import { CRITERION_IDS, TIERS } from "../../../src/scoring/weights";

const answers = (...picks: number[]) => [
  ...picks,
  ...QUESTIONS.slice(picks.length).map(() => QUESTIONS[0].options.length - 1),
];

describe("quiz", () => {
  it("has from 4 to 6 questions, each with at least two options", () => {
    expect(QUESTIONS.length).toBeGreaterThanOrEqual(4);
    expect(QUESTIONS.length).toBeLessThanOrEqual(6);
    for (const { options } of QUESTIONS)
      expect(options.length).toBeGreaterThan(1);
  });
  const find = (question: number, text: RegExp) =>
    QUESTIONS[question].options.findIndex((option) => text.test(option.label));

  it("gives a free-day hunter to who wants fewer days at campus", () => {
    const picks = QUESTIONS.map((q, i) =>
      q.id === "days" ? find(i, /^Sim/) : q.options.length - 1,
    );
    const result = quizResult(picks);
    expect(result.profile.name).toBe("Caçador de dia livre");
    expect(result.tiers.freeDays).toBe("S");
  });
  it("gives an early bird to who prefers mornings", () => {
    const picks = QUESTIONS.map((q, i) =>
      q.id === "shift" ? find(i, /^Manhã/) : q.options.length - 1,
    );
    const result = quizResult(picks);
    expect(result.profile.name).toBe("Madrugador");
    expect(result.shift).toBe("morning");
    expect(result.tiers.preferredShift).toBe("S");
  });
  it("names the afternoon when only that stands out", () => {
    const picks = QUESTIONS.map((q, i) =>
      q.id === "shift"
        ? find(i, /^Tarde/)
        : q.options.findIndex((o) => o.neutral),
    );
    const result = quizResult(picks);
    expect(result.profile.name).toBe("Tardista");
    expect(result.shift).toBe("afternoon");
  });
  it("is balanced when nothing stands out", () => {
    const neutral = QUESTIONS.map((q) => q.options.findIndex((o) => o.neutral));
    expect(quizResult(neutral).profile.name).toBe("Equilibrado");
  });
  it("always gives a tier to every Criterion", () => {
    const { tiers } = quizResult(answers(0, 0, 0, 0));
    for (const id of CRITERION_IDS)
      expect(Object.keys(TIERS)).toContain(tiers[id]);
  });
  it("is deterministic", () => {
    expect(quizResult(answers(0, 1, 0, 1))).toEqual(
      quizResult(answers(0, 1, 0, 1)),
    );
  });
  it("refuses a missing or unknown answer", () => {
    expect(() => quizResult([0])).toThrow(RangeError);
    expect(() => quizResult(QUESTIONS.map(() => 99))).toThrow(RangeError);
  });
});
