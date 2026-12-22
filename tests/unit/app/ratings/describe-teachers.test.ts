import { describe, expect, it } from "vitest";
import type { Reviews } from "../../../../src/adapters/unb/reviews";
import { describeTeachers } from "../../../../src/app/ratings/describe";
import type { Section } from "../../../../src/engine/section";

const picks = [
  { professors: ["ANA SOUZA"] },
  { professors: ["BRUNO LIMA", "ANA SOUZA"] },
  { professors: ["CARLA DIAS"] },
] as unknown as Section[];
const rated = (ratings: Record<string, number>) =>
  ({
    ratings: new Map(
      Object.entries(ratings).map(([name, value]) => [
        name,
        { value, reviews: 3 },
      ]),
    ),
  }) as unknown as Reviews;

describe("the professors of a schedule in one line", () => {
  it("puts the best rated first, each once, and counts the ones without a rating", () => {
    expect(
      describeTeachers(picks, rated({ "ANA SOUZA": 0.7, "BRUNO LIMA": 0.914 })),
    ).toBe("Docentes: Bruno 91% · Ana 70% · 1 sem nota");
  });
  it("does not show a missing rating as a zero", () => {
    expect(describeTeachers(picks, rated({}))).toBe("Docentes ainda sem nota");
  });
});
