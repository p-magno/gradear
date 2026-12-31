import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  type Opinion,
  type Review,
  readReviews,
} from "../../../../src/adapters/unb/reviews";
import {
  byWeight,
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
const opinion = (more: Partial<Opinion> = {}): Opinion => ({
  course: "A",
  professor: "ANA LIMA",
  aspect: "teaching",
  stance: "positive",
  text: "Explica bem.",
  count: 1,
  latest: "2026-03",
  ...more,
});

describe("summaryOf", () => {
  it("weighs each source by the answers behind it", () => {
    const summary = summaryOf([
      review({ count: 9, teaching: 1, recommend: 1, latest: "2025-11" }),
      review({ count: 3, teaching: 0.2, recommend: 0, latest: "2026-03" }),
    ]);
    expect(summary.people).toBe(12);
    expect(summary.teaching).toBeCloseTo(0.8);
    expect(summary.recommend).toBeCloseTo(0.75);
    expect(summary.latest).toBe("2026-03");
  });

  it("weighs each number by its own people, when the source tells them", () => {
    const summary = summaryOf([
      review({
        count: 10,
        counts: { teaching: 3, recommend: 10, difficulty: 0 },
        teaching: 1,
        recommend: null,
      }),
      review({ count: 9, teaching: 0, recommend: 1 }),
    ]);
    expect(summary.teaching).toBeCloseTo(0.25);
    expect(summary.recommend).toBe(1);
  });

  it("adds up sources that each tell a different number", () => {
    const summary = summaryOf([
      review({ count: 4, recommend: null }),
      review({ count: 5, teaching: null }),
    ]);
    expect(summary.rated).toBe(9);
  });

  it("has no number when no source publishes one", () => {
    expect(
      summaryOf([review({ count: 2, teaching: null, recommend: null })]),
    ).toEqual({
      people: 2,
      rated: 0,
      teaching: null,
      recommend: null,
      latest: null,
      withoutTranscript: 0,
    });
    expect(summaryOf([]).people).toBe(0);
  });

  it("keeps the mean between the smallest and the largest of the sources", () => {
    const source = fc.record({
      count: fc.integer({ min: 1, max: 500 }),
      teaching: fc.option(fc.double({ min: 0, max: 1, noNaN: true })),
    });
    fc.assert(
      fc.property(fc.array(source, { maxLength: 6 }), (sources) => {
        const { teaching, people } = summaryOf(
          sources.map((one) => review(one)),
        );
        const told = sources.flatMap((one) =>
          one.teaching === null ? [] : [one.teaching],
        );
        expect(people).toBe(sources.reduce((sum, one) => sum + one.count, 0));
        if (told.length === 0) {
          expect(teaching).toBeNull();
          return;
        }
        expect(teaching).toBeGreaterThanOrEqual(Math.min(...told) - 1e-9);
        expect(teaching).toBeLessThanOrEqual(Math.max(...told) + 1e-9);
      }),
    );
  });
});

describe("describeSummary", () => {
  const say = (more: Partial<Review>) =>
    describeSummary(summaryOf([review(more)]));
  it("says who recommends and how many answered", () => {
    expect(say({ count: 11, recommend: 0.27 })).toBe(
      "27% recomendam · 11 avaliações",
    );
    expect(say({ count: 8, recommend: null })).toBe("8 avaliações");
  });
  it("counts only the answers behind the number it shows", () => {
    const summary = summaryOf([
      review({ count: 4 }),
      review({ count: 2, teaching: null, recommend: null }),
    ]);
    expect(summary).toMatchObject({ people: 6, rated: 4 });
    expect(describeSummary(summary)).toBe(
      "50% recomendam · 4 avaliações, ainda poucas",
    );
  });
  it("says when they are few, or too few for a number", () => {
    expect(say({ count: 4 })).toBe(
      "50% recomendam · 4 avaliações, ainda poucas",
    );
    expect(say({ count: 5 })).toBe("50% recomendam · 5 avaliações");
    expect(say({ count: 1, teaching: null, recommend: null })).toBe(
      "1 avaliação · a nota exige 3 da mesma fonte",
    );
    const apart = review({ count: 2, teaching: null, recommend: null });
    expect(describeSummary(summaryOf([apart, apart]))).toBe(
      "4 avaliações · a nota exige 3 da mesma fonte",
    );
  });
  it("says how many answered without a transcript, when somebody did", () => {
    expect(say({ count: 5, withoutTranscript: 2 })).toBe(
      "50% recomendam · 5 avaliações · 2 sem histórico",
    );
    const sources = [review({ count: 9 }), review({ withoutTranscript: 1 })];
    expect(describeSummary(summaryOf(sources))).toBe(
      "50% recomendam · 15 avaliações · 1 sem histórico",
    );
    expect(
      say({
        count: 3,
        teaching: null,
        recommend: null,
        withoutTranscript: 3,
      }),
    ).toBe("3 avaliações · a nota exige 3 da mesma fonte · 3 sem histórico");
  });
  it("writes the rating out of five, the way it is read here", () => {
    expect(outOfFive(0.46)).toBe("2,3 de 5");
    expect(outOfFive(1)).toBe("5 de 5");
  });
});

describe("habitsOf and clearHabits", () => {
  const known = [
    review({
      traits: {
        attendance: { yes: 1, partly: 1, no: 2 },
        classEnd: { onTime: 2, early: 1, late: 0 },
        tutor: { yes: 1, of: 2 },
      },
    }),
    review({
      traits: {
        attendance: { yes: 2, partly: 0, no: 0 },
        classEnd: { onTime: 1, early: 0, late: 0 },
      },
    }),
  ];
  it("adds up what every source counted", () => {
    expect(habitsOf(known)).toEqual([
      {
        id: "classEnd",
        label: "Aula termina no horário",
        yes: 3,
        no: 0,
        of: 4,
        between: "1 antes",
      },
      {
        id: "attendance",
        label: "Cobra chamada",
        yes: 3,
        no: 2,
        of: 6,
        between: "1 às vezes",
      },
      {
        id: "tutor",
        label: "Tem monitoria",
        yes: 1,
        no: 1,
        of: 2,
        between: "",
      },
    ]);
    expect(habitsOf([review()])).toEqual([]);
  });
  it("puts on a card only what enough people agree on", () => {
    expect(clearHabits(known)).toEqual(["Aula termina no horário"]);
    const roll = (yes: number, of: number) =>
      clearHabits([review({ traits: { attendance: { yes, of } } })]);
    expect(roll(3, 5)).toEqual(["Cobra chamada"]);
    expect(roll(1, 5)).toEqual(["Não cobra chamada"]);
    expect(roll(2, 5)).toEqual([]);
    expect(roll(2, 2)).toEqual([]);
    // "Sometimes" is not "no".
    expect(
      clearHabits([
        review({ traits: { attendance: { yes: 0, partly: 5, no: 0 } } }),
      ]),
    ).toEqual([]);
    expect(
      clearHabits([review({ traits: { tutor: { yes: 0, of: 5 } } })]),
    ).toEqual([]);
  });
});

describe("byWeight and glance", () => {
  const praise = opinion({ count: 5, text: "boa" });
  const more = opinion({ count: 4, text: "ótima" });
  const complaint = opinion({ stance: "negative", text: "ruim" });
  it("puts first what more people back, then the aspect, then the newest", () => {
    const old = opinion({ aspect: "grading", latest: "2024-01", text: "a" });
    const recent = opinion({ aspect: "grading", text: "b" });
    const teaching = opinion({ text: "c" });
    expect(byWeight([old, recent, teaching, more])).toEqual([
      more,
      teaching,
      recent,
      old,
    ]);
  });
  it("shows one of each side when students disagree", () => {
    expect(glance([complaint, more, praise])).toEqual([praise, complaint]);
  });
  it("shows at most two when they do not", () => {
    expect(glance([opinion({ text: "c" }), more, praise])).toEqual([
      praise,
      more,
    ]);
    expect(glance([])).toEqual([]);
  });
});

describe("shortTold", () => {
  const reviews = readReviews(
    [
      {
        schemaVersion: 1,
        source: "undb",
        collectedAt: "2026-12-20",
        reviews: [
          ["A", "ANA LIMA", 6, 0.9],
          ["A", "BIA SOUZA", 2, null],
          ["A", "CAIO REIS", 1, null],
          ["A", "DORA NUNES", 2, null],
          ["B", "BIA SOUZA", 6, 0.8],
        ].map(([course, professor, count, value]) => ({
          course,
          professor,
          count,
          teaching: value,
          recommend: value,
          difficulty: null,
        })),
      },
    ],
    [
      {
        course: "A",
        professor: "DORA NUNES",
        aspect: "teaching",
        stance: "positive",
        text: "explica bem.",
        count: 1,
        latest: "2026-03",
      },
    ],
  );
  it("promises comments only when there is a sentence to read", () => {
    expect(shortTold(reviews, "A", "DORA NUNES")).toBe(
      "há comentários, sem nota",
    );
  });
  it("counts the reviews when they are all there is in the course", () => {
    expect(shortTold(reviews, "A", "CAIO REIS")).toBe(
      "1\u00a0avaliação, ainda sem nota",
    );
    // The rating is of the other course: here there are only two reviews.
    expect(shortTold(reviews, "A", "BIA SOUZA")).toBe(
      "2\u00a0avaliações, ainda sem nota",
    );
  });
  it("says the rating of the course, or why there is none", () => {
    expect(shortTold(reviews, "A", "ANA LIMA")).toBe("didática 4,5 de 5");
    expect(shortTold(reviews, "B", "ANA LIMA")).toBe(
      "nota 90% em outras disciplinas",
    );
    expect(shortTold(reviews, "B", "CARLA INVENTADA")).toBe("sem avaliação");
  });
});
