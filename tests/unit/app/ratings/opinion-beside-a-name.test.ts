import { describe, expect, it } from "vitest";
import type { Reviews } from "../../../../src/adapters/unb/reviews";
import {
  describeRating,
  describeTeachers,
  shortOpinion,
} from "../../../../src/app/ratings/describe";
import type { Section } from "../../../../src/engine/section";

// Invented names.
const reviews = ({
  ratings = {} as Record<string, number>,
  opinions = 0,
  of = 0,
}) =>
  ({
    ratings: new Map(
      Object.entries(ratings).map(([name, value]) => [
        name,
        { value, reviews: 2 },
      ]),
    ),
    opinions: () => Array(opinions).fill({}),
    of: () => Array(of).fill({}),
  }) as unknown as Reviews;

describe("what is said beside the name of a professor", () => {
  const say = (known: Parameters<typeof reviews>[0]) =>
    shortOpinion(reviews(known), "TST0001", "ANA INVENTADA");

  it("is the rating with how many reviews are behind it, when there is one", () => {
    expect(say({ ratings: { "ANA INVENTADA": 0.8 }, opinions: 1 })).toBe(
      describeRating({ value: 0.8, reviews: 2 }),
    );
  });

  it.each([
    ["only comments", { opinions: 1 }],
    ["only reviews", { of: 1 }],
  ])("tells there are reports when there are %s", (_, known) => {
    expect(say(known)).toBe("sem nota, há relatos");
  });

  it("says there is no review when nothing is known", () => {
    expect(say({})).toBe("sem avaliação");
  });

  it("counts a single review in the singular", () => {
    expect(describeRating({ value: 1, reviews: 1 })).toContain("1 avaliação");
  });

  it("tells namesakes apart by the last name, not a middle one", () => {
    const picks = [
      { professors: ["ANA MARIA SOUZA", "ANA LIMA"] },
    ] as unknown as Section[];
    const ratings = { "ANA MARIA SOUZA": 0.9, "ANA LIMA": 0.7 };
    expect(describeTeachers(picks, reviews({ ratings }))).toBe(
      "Docentes: Ana Souza 90% · Ana Lima 70%",
    );
  });
});
