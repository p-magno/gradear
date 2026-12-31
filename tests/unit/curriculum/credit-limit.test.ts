import { expect, it } from "vitest";
import { publishedLimit } from "../../../src/curriculum/published-limit";
import { creditLimit } from "../../../src/curriculum/credit-limit";
import { generateSchedules } from "../../../src/engine/generate";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";

it("reads the largest whole credit count from the published file", () => {
  const file = JSON.stringify({
    curricula: [450, null, 556, 480, -5, 999.9, "999"].map(
      (maxHoursPerTerm) => ({ maxHoursPerTerm }),
    ),
  });
  expect(publishedLimit(() => file)).toBe(37);
  expect(creditLimit(464, 37)).toBe(30);
  expect(creditLimit(null, 37)).toBe(37);
  expect(creditLimit(undefined, 37)).toBe(37);
});
it("fails the build without a file or valid limits", () => {
  expect(() =>
    publishedLimit(() => {
      throw new Error("missing");
    }),
  ).toThrow(/curricula.json/);
  for (const data of [
    {},
    { curricula: [] },
    { curricula: [null, { maxHoursPerTerm: 0 }, { maxHoursPerTerm: "960" }] },
  ]) {
    expect(() => publishedLimit(() => JSON.stringify(data))).toThrow(
      /maxHoursPerTerm/,
    );
  }
});

function search(credits: number, max: number) {
  const candidates = [
    {
      code: "ABC0001",
      credits,
      sections: ["2M12", "3M12"].map((time, i) => ({
        course: "ABC0001",
        id: String(i),
        professors: [],
        campus: "gama",
        room: null,
        seats: null,
        ...parseMeetingTimes(time),
      })),
    },
  ];
  return generateSchedules(
    candidates,
    {
      credits: { min: 1, max },
      required: ["ABC0001"],
      keep: 20,
      travelMinutes: () => 0,
    },
    (picks) => Number(picks[0].id),
  );
}
// The offered credit totals of the eight mandatory lists. The sections here are invented.
it.each([
  ["7111/1", 3, 34],
  ["7111/1", 5, 34],
  ...["7111/1", "7111/2"].flatMap((code) => [
    [code, 9, 64],
    [code, 10, 62],
    [code, 11, 64],
  ]),
] as [string, number, number][])(
  "Medicina %s term %i fits again",
  (_code, _term, credits) => {
    expect(search(credits, 32).found).toBe(0);
    expect(search(credits, creditLimit(960, 70)).found).toBe(2);
  },
);
it("keeps Software Engineering's schedules and order", () => {
  const max = creditLimit(480, 70);
  expect(max).toBe(32);
  expect(search(32, max)).toEqual(search(32, 32));
  expect(search(33, max).found).toBe(0);
});
