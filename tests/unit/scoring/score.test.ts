import { describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";
import { type CriterionId, NO_CONTEXT } from "../../../src/criteria/criteria";
import { factsOf } from "../../../src/criteria/facts";
import { breakdownOf, scoreOf } from "../../../src/scoring/score";
import {
  type Weights,
  NO_WEIGHTS,
  relevantWeights,
  weightsFromPoints,
  weightsFromTiers,
} from "../../../src/scoring/weights";

const facts = (times: string) =>
  factsOf([
    {
      course: "A",
      id: "01",
      campus: "gama",
      professors: [],
      room: null,
      seats: null,
      ...parseMeetingTimes(times),
    },
  ]);
const only = (weights: Partial<Weights>): Weights => ({
  ...NO_WEIGHTS,
  ...weights,
});

describe("scoreOf", () => {
  it("is 100 when every chosen criterion is full", () => {
    expect(scoreOf(facts("24M12"), NO_CONTEXT, only({ noWeekend: 4 }))).toBe(
      100,
    );
  });
  it("weighs one criterion against another", () => {
    const weights = only({ noWeekend: 3, freeLunch: 1 });
    expect(scoreOf(facts("7M12"), NO_CONTEXT, weights)).toBe(25);
  });
  it("is 0 when no criterion was chosen", () => {
    expect(scoreOf(facts("24M12"), NO_CONTEXT, NO_WEIGHTS)).toBe(0);
  });
});

describe("breakdownOf", () => {
  it("shows the points each chosen criterion won, out of what it could", () => {
    const weights = only({ noWeekend: 3, freeLunch: 1 });
    expect(breakdownOf(facts("7M12"), NO_CONTEXT, weights)).toEqual([
      {
        id: "noWeekend",
        label: "Sem sábado",
        value: 0,
        points: 0,
        max: 75,
        explanation: "Tem aula no sábado",
      },
      {
        id: "freeLunch",
        label: "Almoço livre",
        value: 1,
        points: 25,
        max: 25,
        explanation: "Almoço livre em 1 de 1 dia com aula",
      },
    ]);
  });
  it("is empty when no criterion was chosen", () => {
    expect(breakdownOf(facts("24M12"), NO_CONTEXT, NO_WEIGHTS)).toEqual([]);
  });
});

describe("weights", () => {
  it("makes each tier worth twice the next one", () => {
    const weights = weightsFromTiers({
      noWeekend: "S",
      freeLunch: "A",
      freeDays: "B",
      fewGaps: "C",
      unlocks: "off",
    });
    expect(weights).toEqual(
      only({ noWeekend: 8, freeLunch: 4, freeDays: 2, fewGaps: 1 }),
    );
  });
  it("uses the points of the character sheet as they are", () => {
    expect(weightsFromPoints({ seatsLeft: 7 })).toEqual(only({ seatsLeft: 7 }));
  });
  it.each([-1, Number.NaN, Number.POSITIVE_INFINITY])(
    "refuses %s points",
    (points) => {
      const weigh = () =>
        weightsFromPoints({ seatsLeft: points } as Record<CriterionId, number>);
      expect(weigh).toThrow(RangeError);
      expect(weigh).toThrow(String(points));
    },
  );

  it("turns off what has no data to judge by", () => {
    const weights = only({ noWeekend: 2, professorRating: 8, avoidedSlots: 4 });
    expect(relevantWeights(weights, NO_CONTEXT)).toEqual(
      only({ noWeekend: 2 }),
    );
    const context = {
      ...NO_CONTEXT,
      ratings: new Map([["ANA", { value: 1, reviews: 3 }]]),
      avoid: parseMeetingTimes("2M1").week,
    };
    expect(relevantWeights(weights, context)).toEqual(weights);
  });

  it.each([
    ["preferredShift", { shift: "morning" as const }],
    ["difficultyBalance", { difficulty: new Map([["A", 0.5]]) }],
    [
      "difficultyBalance",
      { passRates: new Map([["A", { students: 30, passed: 30 }]]) },
    ],
  ])("counts %s only once its data is there", (id, data) => {
    const weights = only({ noWeekend: 2, [id]: 1 });
    expect(relevantWeights(weights, NO_CONTEXT)).toEqual(
      only({ noWeekend: 2 }),
    );
    expect(relevantWeights(weights, { ...NO_CONTEXT, ...data })).toEqual(
      weights,
    );
  });

  it.each([
    ["too few students", { students: 29, passed: 1 }],
    ["an unknown number of students", { passed: 0, students: undefined }],
  ])("does not count the difficulty by a pass rate of %s", (_, rate) => {
    const weights = only({ noWeekend: 2, difficultyBalance: 1 });
    expect(
      relevantWeights(weights, {
        ...NO_CONTEXT,
        passRates: new Map([["A", rate]]),
      }),
    ).toEqual(only({ noWeekend: 2 }));
  });

  it("counts the seats left only when some section tells them", () => {
    const weights = only({ noWeekend: 2, seatsLeft: 1 });
    expect(relevantWeights(weights, NO_CONTEXT)).toEqual(
      only({ noWeekend: 2 }),
    );
    expect(
      relevantWeights(weights, { ...NO_CONTEXT, seatsKnown: true }),
    ).toEqual(weights);
  });
});
