import { describe, expect, it } from "vitest";
import { homeCampusesOf } from "../../../src/curriculum/home-campus";

const course = (code: string, mandatory = true) => ({ code, mandatory });
const offered = (at: Record<string, readonly string[]>) =>
  new Map(
    Object.entries(at).map(([code, campuses]) => [
      code,
      { sections: campuses.map((campus) => ({ campus })) },
    ]),
  );

describe("homeCampusesOf", () => {
  it("is the campus where most mandatory courses of the degree are given", () => {
    const at = offered({
      PAD0028: ["darcy-ribeiro", "darcy-ribeiro", "unknown"],
      LIP0050: ["darcy-ribeiro"],
      LIP0174: ["darcy-ribeiro", "planaltina"],
    });
    const courses = [course("PAD0028"), course("LIP0050"), course("LIP0174")];
    expect(homeCampusesOf({ courses }, at)).toEqual(["darcy-ribeiro"]);
  });

  it("counts courses, not sections: one course with many does not decide", () => {
    const at = offered({
      AAA0001: Array(20).fill("darcy-ribeiro"),
      BBB0001: ["gama"],
      BBB0002: ["gama"],
    });
    const courses = [course("AAA0001"), course("BBB0001"), course("BBB0002")];
    expect(homeCampusesOf({ courses }, at)).toEqual(["gama"]);
  });

  it("is every campus near the first, in the order the screen lists them", () => {
    const at = offered({
      AAA0001: ["planaltina"],
      AAA0002: ["planaltina"],
      AAA0003: ["planaltina"],
      BBB0001: ["darcy-ribeiro"],
      BBB0002: ["darcy-ribeiro"],
      CCC0001: ["gama"],
    });
    const courses = [...at.keys()].map((code) => course(code));
    expect(homeCampusesOf({ courses }, at)).toEqual([
      "darcy-ribeiro",
      "planaltina",
    ]);
  });

  it("reads the optional courses only when no mandatory one has a known campus", () => {
    const at = offered({
      AAA0001: ["unknown"],
      BBB0001: ["ceilandia"],
      CCC0001: ["gama"],
    });
    const optional = [course("BBB0001", false)];
    expect(
      homeCampusesOf({ courses: [course("AAA0001"), ...optional] }, at),
    ).toEqual(["ceilandia"]);
    expect(
      homeCampusesOf({ courses: [course("CCC0001"), ...optional] }, at),
    ).toEqual(["gama"]);
  });

  it("is nothing when the offering does not tell", () => {
    const courses = [course("AAA0001"), course("BBB0001", false)];
    expect(homeCampusesOf({ courses }, offered({}))).toEqual([]);
    expect(
      homeCampusesOf({ courses }, offered({ AAA0001: ["unknown", "mars"] })),
    ).toEqual([]);
  });
});
