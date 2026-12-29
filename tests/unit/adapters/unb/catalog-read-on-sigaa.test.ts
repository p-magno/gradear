import { describe, expect, it } from "vitest";
import { readCatalog } from "../../../../src/adapters/unb/catalog";

// What the public file has today for each one, and what SIGAA asks for.
const READ = [
  ["FCE0256", "FAR0177", "FCE0932"],
  ["FCE0370", "FAR0004", "FCE0936"],
] as const;
const ALL_THREE = ["FAR0004", "FAR0172", "FAR0177"];

const entry = (code: string, equivalents: unknown, more = {}) => ({
  code,
  name: code,
  unit: "FACULDADE DE CEILÂNDIA",
  equivalents,
  prerequisites: [["FCE0246"]],
  ...more,
});

const offered = (course: ReturnType<typeof entry>) => ({
  offering: { courses: [course] },
});
const cited = (course: ReturnType<typeof entry>) => ({
  offering: { courses: [] },
  catalog: { courses: { [course.code]: course } },
});

describe.each([
  ["offered", offered],
  ["only cited", cited],
])("a course read on SIGAA before the data has it, %s", (_, file) => {
  it.each(READ)("%s no longer takes %s alone", (code, old, own) => {
    const { courses } = readCatalog(file(entry(code, [[old]])));
    expect(courses.get(code)).toEqual({
      code,
      name: code === "FCE0256" ? "Fce0256" : "Fce0370",
      unit: "FACULDADE DE CEILÂNDIA",
      equivalents: [ALL_THREE, [own]],
      prerequisites: [["FCE0246"]],
      equivalencesCheckedAt: "2026-12-29",
    });
  });

  it.each(READ)("%s keeps what the data says once it is checked", (code) => {
    const day = { equivalencesCheckedAt: "2027-01-01" };
    const { courses } = readCatalog(file(entry(code, [["ABC0001"]], day)));
    expect(courses.get(code)).toMatchObject({
      equivalents: [["ABC0001"]],
      ...day,
    });
  });

  it("leaves every other course as published", () => {
    const { courses } = readCatalog(file(entry("FAR0177", [["FCE0256"]])));
    expect(courses.get("FAR0177")?.equivalents).toEqual([["FCE0256"]]);
    expect(courses.get("FAR0177")).not.toHaveProperty("equivalencesCheckedAt");
    expect(courses.size).toBe(1);
  });
});
