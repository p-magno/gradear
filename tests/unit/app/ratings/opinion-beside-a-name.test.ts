import { describe, expect, it } from "vitest";
import type { Review, Reviews } from "../../../../src/adapters/unb/reviews";
import {
  describeRating,
  describeTeachers,
  shortOpinion,
} from "../../../../src/app/ratings/describe";
import {
  describeSummary,
  summaryOf,
} from "../../../../src/app/ratings/summary";
import type { Section } from "../../../../src/engine/section";

// Invented names.
const reviews = ({
  ratings = {} as Record<string, number>,
  opinions = 0,
  of = [] as object[],
}) =>
  ({
    ratings: new Map(
      Object.entries(ratings).map(([name, value]) => [
        name,
        { value, reviews: 2 },
      ]),
    ),
    opinions: () => Array(opinions).fill({}),
    of: () => of,
  }) as unknown as Reviews;

/** Counted by a source that has too few of them to publish a number. */
const counted = (count: number) => ({ count, teaching: null, recommend: null });

describe("what is said beside the name of a professor", () => {
  const say = (known: Parameters<typeof reviews>[0]) =>
    shortOpinion(reviews(known), "TST0001", "ANA INVENTADA");

  it("is the rating with how many reviews are behind it, when there is one", () => {
    const said = say({ ratings: { "ANA INVENTADA": 0.8 }, opinions: 1 });
    expect(said).toContain("80%");
    expect(said).toContain("2 avaliações");
  });

  it("promises reports only when there is a sentence to read", () => {
    expect(say({ opinions: 1 })).toBe("sem nota, há relatos");
    expect(say({ opinions: 1, of: [counted(2)] })).toBe("sem nota, há relatos");
    expect(say({})).toBe("sem avaliação");
  });

  // The space does not break: in a narrow cell the number would end the line alone.
  it("counts the reviews when they are all there is", () => {
    expect(say({ of: [counted(1)] })).toBe("1\u00a0avaliação, ainda sem nota");
    expect(say({ of: [counted(2)] })).toBe("2\u00a0avaliações, ainda sem nota");
  });

  it("adds up the sources, as the details of the section do", () => {
    const of = [counted(1), counted(2)];
    expect(say({ of })).toBe("3\u00a0avaliações, ainda sem nota");
    expect(describeSummary(summaryOf(of as unknown as Review[]))).toContain(
      "3 avaliações",
    );
  });

  it("keeps the rating of whoever has one, even with a single review here", () => {
    const ratings = { "ANA INVENTADA": 0.8 };
    expect(say({ ratings, of: [counted(1)] })).toBe(say({ ratings }));
  });

  it("never counts zero reviews for whoever has only the habits told", () => {
    expect(say({ of: [counted(0)] })).not.toMatch(/\d/);
  });

  it("counts a single review in the singular", () => {
    const said = describeRating({ value: 1, reviews: 1 });
    expect(said).toContain("1 avaliação");
    expect(said).not.toContain("avaliações");
  });

  it("tells namesakes apart by the last name, not a middle one", () => {
    const picks = [
      { professors: ["ANA MARIA SOUZA", "ANA LIMA"] },
    ] as unknown as Section[];
    const ratings = { "ANA MARIA SOUZA": 0.9, "ANA LIMA": 0.7 };
    expect(describeTeachers(picks, reviews({ ratings }))).toMatch(
      /Ana Souza 90%.*Ana Lima 70%/,
    );
  });
});
