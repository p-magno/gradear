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
    const newer = review({ latest: "2026-03" });
    const older = review({ latest: "2025-11" });
    expect(summaryOf([newer, older]).latest).toBe("2026-03");
    expect(summaryOf([older, newer]).latest).toBe("2026-03");
  });

  it("shows who recommends even without a rating for the classes", () => {
    const said = describeSummary(summaryOf([review({ teaching: null })]));
    expect(said).toContain("50%");
    expect(said).toContain("6 avaliações");
  });

  it("counts a single answer in the singular", () => {
    const said = describeSummary(summaryOf([review({ count: 1 })]));
    expect(said).toContain("1 avaliação");
    expect(said).not.toContain("avaliações");
  });

  it("keeps one decimal in the rating out of five", () => {
    expect(outOfFive(0.4567)).toMatch(/^2,3 /);
  });
});

describe("habits at their edges", () => {
  it("words the answers in between by what was asked", () => {
    const answers = { yes: 1, partly: 2, no: 0 };
    const between = (traits: Review["traits"]) =>
      habitsOf([review({ traits })])[0].between;
    const material = between({ material: answers });
    const attendance = between({ attendance: answers });
    expect(material).toMatch(/^2 \S/);
    expect(attendance).toMatch(/^2 \S/);
    expect(material).not.toBe(attendance);
  });

  it("puts on a card what three people agree on", () => {
    const known = [review({ traits: { tutor: { yes: 3, of: 3 } } })];
    expect(clearHabits(known)).toEqual([habitsOf(known)[0].label]);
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
  const cell = (comments: object[], of: object[] = []) =>
    shortTold(
      {
        of: () => of,
        opinions: () => comments,
        ratings: new Map(),
      } as unknown as Reviews,
      "TST0001",
      "ANA INVENTADA",
    );

  it("is not the same as knowing nothing, and shows no number", () => {
    expect(cell([{}])).not.toBe(cell([]));
    expect(cell([{}])).toMatch(/^\D+$/);
  });

  it("does not deny a rating to who has only the recommendation told", () => {
    const recommended = { count: 4, teaching: null, recommend: 0.75 };
    expect(cell([], [recommended])).not.toContain("ainda sem nota");
  });
});
