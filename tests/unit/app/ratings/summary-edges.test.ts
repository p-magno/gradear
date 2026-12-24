import { describe, expect, it } from "vitest";
import type {
  Opinion,
  Review,
  Reviews,
} from "../../../../src/adapters/unb/reviews";
import {
  clearHabits,
  describeSummary,
  glance,
  habitsOf,
  outOfFive,
  shortTold,
  summaryOf,
} from "../../../../src/app/ratings/summary";

const review = (more: Partial<Review> = {}): Review => ({
  source: "UnDb",
  count: 6,
  teaching: 0.8,
  recommend: 0.5,
  ...more,
});

describe("a summary at its edges", () => {
  it("dates by the newest answer, in whatever order the sources come", () => {
    expect(
      summaryOf([review({ latest: "2026-03" }), review({ latest: "2025-11" })])
        .latest,
    ).toBe("2026-03");
  });

  it("shows who recommends even without a rating for the classes", () => {
    expect(describeSummary(summaryOf([review({ teaching: null })]))).toBe(
      "50% recomendam · 6 avaliações",
    );
  });

  it("counts a single answer in the singular", () => {
    expect(describeSummary(summaryOf([review({ count: 1 })]))).toContain(
      "1 avaliação,",
    );
  });

  it("keeps one decimal in the rating out of five", () => {
    expect(outOfFive(0.4567)).toBe("2,3 de 5");
  });
});

describe("habits at their edges", () => {
  it("words the answers in between by what was asked", () => {
    const [habit] = habitsOf([
      review({ traits: { material: { yes: 1, partly: 2, no: 0 } } }),
    ]);
    expect(habit.between).toBe("2 em parte");
  });

  it("puts on a card what three people agree on", () => {
    expect(
      clearHabits([review({ traits: { tutor: { yes: 3, of: 3 } } })]),
    ).toEqual(["Tem monitoria"]);
  });
});

describe("two sentences at a glance", () => {
  it("finds the praise behind complaints that more people back", () => {
    const opinion = (stance: Opinion["stance"], count: number): Opinion => ({
      course: "TST0001",
      professor: "ANA INVENTADA",
      aspect: "teaching",
      stance,
      text: `${stance} ${count}`,
      count,
      latest: "2026-03",
    });
    const worst = opinion("negative", 5);
    const praise = opinion("positive", 1);
    expect(glance([worst, opinion("negative", 4), praise])).toEqual([
      worst,
      praise,
    ]);
  });
});

describe("the cell of a professor with comments and no answers", () => {
  it("says there are comments", () => {
    const reviews = {
      of: () => [],
      opinions: () => [{}],
      ratings: new Map(),
    } as unknown as Reviews;
    expect(shortTold(reviews, "TST0001", "ANA INVENTADA")).toBe(
      "há comentários, sem nota",
    );
  });
});
