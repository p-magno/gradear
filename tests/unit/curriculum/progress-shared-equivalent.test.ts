import { describe, expect, it } from "vitest";
import { fulfilledIn } from "../../../src/curriculum/progress";
import type {
  Curriculum,
  CurriculumCourse,
} from "../../../src/curriculum/read";

const course = (code: string, mandatory: boolean): CurriculumCourse => ({
  code,
  name: code,
  hours: 60,
  suggestedTerm: null,
  mandatory,
  unit: null,
  prerequisites: [],
  equivalents: [["OLD0001"]],
});
const curriculum = (...courses: CurriculumCourse[]) =>
  ({ courses }) as unknown as Curriculum;
const counted = (matrix: Curriculum) => [
  ...fulfilledIn(matrix, new Set(["OLD0001"])),
];

describe("a passed course that is equivalent to courses of the matrix", () => {
  it("counts for an optional course when no mandatory one asks for it", () => {
    expect(counted(curriculum(course("OPT0001", false)))).toEqual(["OPT0001"]);
  });

  it("counts for the mandatory one first, even when it is listed later", () => {
    const matrix = curriculum(
      course("OPT0001", false),
      course("MAN0001", true),
    );
    expect(counted(matrix)).toEqual(["MAN0001"]);
  });
});
