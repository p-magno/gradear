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
  it("tells two people of the same first name apart, and says when nobody is set", () => {
    const two = [
      { professors: ["ANA SOUZA", "ANA LIMA"] },
    ] as unknown as Section[];
    expect(
      describeTeachers(two, rated({ "ANA SOUZA": 0.7, "ANA LIMA": 0.9 })),
    ).toBe("Docentes: Ana Lima 90% · Ana Souza 70%");
    expect(
      describeTeachers([{ professors: [] }] as unknown as Section[], rated({})),
    ).toBe("Docentes a definir");
  });
  it("does not show a missing rating as a zero", () => {
    expect(describeTeachers(picks, rated({}))).toBe("Docentes ainda sem nota");
  });
});
