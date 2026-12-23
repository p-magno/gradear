import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readReviews } from "../../../../src/adapters/unb/reviews";

const review = {
  course: "TST0001",
  professor: "ANA",
  count: 5,
  teaching: 0.8,
  recommend: 0.6,
  difficulty: 1,
};
const file = (...reviews: object[]) => ({
  schemaVersion: 1,
  source: "undb",
  collectedAt: "2026-12-19",
  reviews,
});

describe("readReviews", () => {
  it("rates a professor by teaching and by how many recommend them", () => {
    const { ratings } = readReviews([file(review)]);
    expect(ratings.get("ANA")).toEqual({ value: 0.7, reviews: 5 });
  });
  it("weighs each course of the professor by its number of reviews", () => {
    const other = {
      ...review,
      course: "TST0002",
      count: 15,
      teaching: 0.4,
      recommend: 0.2,
    };
    const { ratings } = readReviews([file(review, other)]);
    expect(ratings.get("ANA")?.value).toBeCloseTo((0.7 * 5 + 0.3 * 15) / 20);
    expect(ratings.get("ANA")?.reviews).toBe(20);
  });
  it("rates by the teaching alone when a source does not ask about the recommendation", () => {
    const site = {
      ...file({ ...review, recommend: null }),
      source: "avaliaunb",
    };
    const { ratings, of } = readReviews([site]);
    expect(ratings.get("ANA")).toEqual({ value: 0.8, reviews: 5 });
    expect(of("TST0001", "ANA")[0]?.source).toBe("AvaliaUnB");
  });
  it("does the same for the difficulty of a course", () => {
    const other = { ...review, professor: "BIA", count: 15, difficulty: 0.5 };
    const { difficulty } = readReviews([file(review, other)]);
    expect(difficulty.get("TST0001")).toBeCloseTo((5 + 7.5) / 20);
  });
  it("leaves out of the rating what has too few reviews, but still shows the count", () => {
    const few = {
      ...review,
      count: 2,
      teaching: null,
      recommend: null,
      difficulty: null,
    };
    const { ratings, difficulty, of } = readReviews([file(few)]);
    expect(ratings.has("ANA")).toBe(false);
    expect(difficulty.has("TST0001")).toBe(false);
    expect(of("TST0001", "ANA")).toEqual([
      { source: "UnDb", count: 2, teaching: null, recommend: null },
    ]);
  });
  it("puts two sources side by side and weighs both in the rating", () => {
    const sheet = {
      ...file({
        ...review,
        count: 15,
        teaching: 0.4,
        recommend: 0.2,
        latest: "2026-03",
      }),
      source: "spreadsheet",
    };
    const { ratings, of } = readReviews([file(review), sheet]);
    expect(ratings.get("ANA")?.value).toBeCloseTo((0.7 * 5 + 0.3 * 15) / 20);
    expect(
      of("TST0001", "ANA").map(({ source, latest }) => [source, latest]),
    ).toEqual([
      ["UnDb", undefined],
      ["Planilha @UnBGeral", "2026-03"],
    ]);
  });
  it("weighs each person of the groups as one review, beside the other two", () => {
    const groups = {
      ...file({ ...review, teaching: 0.2, recommend: 0 }),
      source: "groups",
    };
    const sheet = { ...file(review), source: "spreadsheet" };
    const { ratings, of } = readReviews([file(review), sheet, groups]);
    expect(ratings.get("ANA")?.value).toBeCloseTo((0.7 * 10 + 0.1 * 5) / 15);
    expect(ratings.get("ANA")?.reviews).toBe(15);
    expect(of("TST0001", "ANA")[2]?.source).toBe("Grupos de WhatsApp");
  });
  describe.each(["groups", "questionnaire"])(
    "with a count for each number (%s)",
    (source) => {
      const fromSource = (
        teaching: number | null,
        recommend: number | null,
        difficulty: number | null,
        counts: { teaching: number; recommend: number; difficulty: number },
      ) => ({
        ...file({
          ...review,
          count: Math.max(...Object.values(counts)),
          counts,
          teaching,
          recommend,
          difficulty,
        }),
        source,
      });
      const sheet = { ...file(review), source: "spreadsheet" };
      it.each([
        ["didactics", 0.2, null, { teaching: 3, recommend: 1, difficulty: 8 }],
        [
          "recommendation",
          null,
          0.2,
          { teaching: 1, recommend: 3, difficulty: 8 },
        ],
      ])("rates with %s alone, by the people behind it", (_, t, r, counts) => {
        const { ratings } = readReviews([
          sheet,
          fromSource(t, r, null, counts),
        ]);
        expect(ratings.get("ANA")?.value).toBeCloseTo((0.7 * 5 + 0.2 * 3) / 8);
        expect(ratings.get("ANA")?.reviews).toBe(8);
      });
      it("weighs each of the two numbers by its own people", () => {
        const counts = { teaching: 9, recommend: 3, difficulty: 0 };
        const { ratings } = readReviews([fromSource(0.8, 0.4, null, counts)]);
        expect(ratings.get("ANA")?.value).toBeCloseTo(0.7);
        expect(ratings.get("ANA")?.reviews).toBe(9);
      });
      it("keeps a row with only the routine, and drops an empty one", () => {
        const counts = { teaching: 0, recommend: 0, difficulty: 0 };
        const routine = fromSource(null, null, null, counts);
        expect(readReviews([routine]).of("TST0001", "ANA")).toEqual([]);
        Object.assign(routine.reviews[0]!, {
          traits: { oldExams: { yes: 3, of: 3 } },
        });
        const { ratings, difficulty, of } = readReviews([routine]);
        expect(of("TST0001", "ANA")[0]?.traits).toEqual({
          oldExams: { yes: 3, of: 3 },
        });
        expect(ratings.size + difficulty.size).toBe(0);
      });
      it("counts difficulty by its own people, and keeps the traits without a rating", () => {
        const only = fromSource(null, null, 0.5, {
          teaching: 0,
          recommend: 0,
          difficulty: 15,
        });
        Object.assign(only.reviews[0]!, {
          count: 20,
          traits: { tutor: { yes: 3, of: 3 } },
        });
        const { ratings, difficulty, of } = readReviews([sheet, only]);
        expect(difficulty.get("TST0001")).toBeCloseTo((1 * 5 + 0.5 * 15) / 20);
        expect(ratings.get("ANA")).toEqual({ value: 0.7, reviews: 5 });
        expect(of("TST0001", "ANA")[1]?.traits).toEqual({
          tutor: { yes: 3, of: 3 },
        });
      });
    },
  );
  it("finds nothing for a professor nobody reviewed", () => {
    expect(readReviews([file(review)]).of("TST0001", "CAIO")).toEqual([]);
    expect(readReviews([]).ratings.size).toBe(0);
  });
  it.each([
    null,
    {},
    { ...file(review), schemaVersion: 2 },
    { ...file(), source: "other" },
  ])("refuses another kind of file: %o", (json) => {
    expect(() => readReviews([json])).toThrow(/reviews/i);
  });
  it("reads the sample, whose professors all teach in the sample offering", () => {
    const read = (name: string) =>
      JSON.parse(readFileSync(`data/sample/${name}.json`, "utf8"));
    const teaching = new Set(
      read("offering").courses.flatMap(
        (c: { sections: { professors: string[] }[] }) =>
          c.sections.flatMap((s) => s.professors),
      ),
    );
    for (const { professor } of read("reviews-undb").reviews) {
      expect(teaching).toContain(professor);
    }
    expect(readReviews([read("reviews-undb")]).ratings.size).toBeGreaterThan(5);
  });
});

it("sums all sources for the same course and normalized professor only", () => {
  const reviews = readReviews([
    file(
      review,
      { ...review, course: "TST0002" },
      { ...review, professor: "BIA" },
    ),
    {
      ...file({ ...review, professor: "Ána", count: 2 }),
      source: "spreadsheet",
    },
  ]);
  expect(reviews.count("TST0001", "  aná ")).toBe(7);
  expect(reviews.count("TST0001", "OTHER")).toBe(0);
});
