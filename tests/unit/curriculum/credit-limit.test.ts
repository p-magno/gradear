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
  expect(creditLimit(14, 37)).toBe(0);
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

function search(loads: number[], max: number) {
  const candidates = loads.map((credits, index) => {
    const code = "ABC000" + index;
    const time = [
      "2M1",
      "3M1",
      "4M1",
      "5M1",
      "6M1",
      "2T1",
      "3T1",
      "4T1",
      "5T1",
    ][index];
    return {
      code,
      credits,
      sections: (index === 0 ? [time, "6T1"] : [time]).map((slot, i) => ({
        course: code,
        id: String(i),
        professors: [],
        campus: "gama",
        room: null,
        seats: null,
        ...parseMeetingTimes(slot),
      })),
    };
  });
  return generateSchedules(
    candidates,
    {
      credits: { min: 1, max },
      required: candidates.map(({ code }) => code),
      keep: 20,
      travelMinutes: () => 0,
    },
    (picks) => Number(picks[0].id),
  );
}
// Mandatory credit loads in the 2027.1 offering, with invented non-overlapping sections.
const medicine: [string, number, number[]][] = [
  ["7111/1", 3, [2, 8, 4, 4, 2, 2, 2, 6, 4]],
  ["7111/1", 5, [4, 2, 16, 8, 4]],
];
for (const code of ["7111/1", "7111/2"]) {
  medicine.push(
    [code, 9, [64]],
    [code, 10, [20, 22, 10, 10]],
    [code, 11, [22, 22, 10, 10]],
  );
}
it.each(medicine)("Medicina %s term %i fits again", (_code, _term, credits) => {
  expect(search(credits, 32).found).toBe(0);
  expect(search(credits, creditLimit(960, 70)).found).toBe(2);
});
it("keeps Software Engineering's schedules and order", () => {
  const max = creditLimit(480, 70);
  expect(max).toBe(32);
  const courses = [8, 6, 6, 4, 4, 4];
  const before = search(courses, 32);
  expect(before.found).toBe(2);
  expect(search(courses, max)).toEqual(before);
  expect(search([...courses, 1], max).found).toBe(0);
});
