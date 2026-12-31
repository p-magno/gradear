import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { currentVersions } from "../../../src/curriculum/current";
import { degreesOf, readCurricula } from "../../../src/curriculum/read";

const course = {
  code: "MAT0025",
  name: "CÁLCULO 1",
  hours: 90,
  suggestedTerm: 1,
  mandatory: true,
  prerequisites: [],
  equivalents: [],
};
/** The versions of one invented degree, in the order the screen lists them. */
const versionsOf = (...list: [code: string, from?: string][]) =>
  degreesOf(
    readCurricula({
      curricula: list.map(([code, effectiveFrom]) => ({
        degree: "CURSO INVENTADO",
        code,
        effectiveFrom,
        courses: [course],
      })),
    }),
  )[0].versions;
const shifts: Record<string, "day" | "night"> = { 100: "day", 200: "night" };
const shiftOf = (code: string) => shifts[code.split("/")[0]] ?? null;
const current = (
  versions: ReturnType<typeof versionsOf>,
  year = 2027,
): string[] => [...currentVersions(versions, year, shiftOf)].sort();

describe("currentVersions", () => {
  it("marks the newest version of each confirmed shift", () => {
    const versions = versionsOf(
      ["100/1", "2016.1"],
      ["100/2", "2020.1"],
      ["200/1", "2011.1"],
      ["200/2", "2018.2"],
    );
    expect(current(versions)).toEqual(["100/2", "200/2"]);
  });

  it("marks only one when no shift is confirmed, however many degree codes there are", () => {
    const versions = versionsOf(["300/1", "2020.1"], ["400/1", "2018.2"]);
    expect(current(versions)).toEqual(["300/1"]);
  });

  it("keeps the mark on the newest version when it is the one without a shift", () => {
    const versions = versionsOf(
      ["300/2", "2026.1"],
      ["200/1", "2018.2"],
      ["400/1", "2017.1"],
    );
    expect(current(versions)).toEqual(["200/1", "300/2"]);
  });

  it("leaves out what is not in force yet, in each shift", () => {
    const versions = versionsOf(
      ["100/2", "2028.1"],
      ["100/1", "2027.1"],
      ["200/2", "2028.1"],
      ["200/1", "2018.2"],
    );
    expect(current(versions)).toEqual(["100/1", "200/1"]);
  });

  it("takes a version without a year as already in force", () => {
    expect(current(versionsOf(["100/1"], ["200/1"]))).toEqual([
      "100/1",
      "200/1",
    ]);
  });

  it("marks nothing when no version is in force, and nothing in an empty list", () => {
    expect(current(versionsOf(["100/1", "2028.1"]))).toEqual([]);
    expect(current([])).toEqual([]);
  });

  it("never marks a version without a number, whatever else the degree has", () => {
    const copy = "nf-curso-inventado-bacharelado-2020.1";
    expect(current(versionsOf([copy, "2020.1"]))).toEqual([]);
    expect(current(versionsOf([copy, "2020.1"], ["100/-2", "2017.1"]))).toEqual(
      [],
    );
    expect(current(versionsOf([copy, "2020.1"], ["100/1", "2011.1"]))).toEqual([
      "100/1",
    ]);
    // The only one with a number is not in force yet: the copy does not take its place.
    expect(current(versionsOf([copy, "2020.1"], ["100/1", "2028.1"]))).toEqual(
      [],
    );
  });

  it("never loses the mark there was before the shifts, and adds at most one for each", () => {
    fc.assert(
      fc.property(
        fc.uniqueArray(
          fc.record({
            degree: fc.constantFrom("100", "200", "300"),
            version: fc.integer({ min: 1, max: 9 }),
            year: fc.integer({ min: 2010, max: 2030 }),
          }),
          { minLength: 1, selector: (v) => `${v.degree}/${v.version}` },
        ),
        (list) => {
          const versions = versionsOf(
            ...list.map(({ degree, version, year }): [string, string] => [
              `${degree}/${version}`,
              `${year}.1`,
            ]),
          );
          const before = versions.find((v) => (v.inForceFrom ?? 0) <= 2027);
          const marked = currentVersions(versions, 2027, shiftOf);
          expect(marked.has(before?.code ?? "")).toBe(before !== undefined);
          expect(marked.size).toBeLessThanOrEqual(3);
        },
      ),
    );
  });
});
