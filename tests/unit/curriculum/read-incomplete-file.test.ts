import { describe, expect, it } from "vitest";
import {
  degreesOf,
  readCurricula,
  refusedIn,
} from "../../../src/curriculum/read";

const course = (extra: object = {}) => ({
  code: "TST0001",
  name: "CURSO INVENTADO",
  hours: 60,
  ...extra,
});
const file = (code: string, extra: object = {}) => ({
  degree: "CURSO DE TESTES",
  code,
  courses: [course()],
  ...extra,
});
const read = (...curricula: unknown[]) => readCurricula({ curricula });
const codes = (curricula: readonly { code: string }[]) =>
  curricula.map(({ code }) => code);

describe("a curriculum with fields nobody can trust", () => {
  it.each([
    ["hours that are not whole", course({ hours: 1.5 })],
    ["hours written as text", course({ hours: "60" })],
    ["no name", course({ name: undefined })],
  ])("is refused when a course has %s", (_, bad) => {
    expect(read(file("1111/1", { courses: [bad] }))).toEqual([]);
  });

  it("is refused without the name of the degree", () => {
    expect(read(file("1111/1", { degree: undefined }))).toEqual([]);
  });

  it("keeps an optional-hours total of zero apart from unknown", () => {
    const [one] = read(file("1111/1", { minElectiveHours: 0 }));
    expect(one.optionalHours).toBe(0);
    expect(read(file("1111/1"))[0].optionalHours).toBeNull();
  });

  it("takes the year only from the start of the date", () => {
    const year = (effectiveFrom: string) =>
      read(file("1111/1", { effectiveFrom }))[0].inForceFrom;
    expect(year("2019.1")).toBe(2019);
    expect(year("01/03/2019")).toBeNull();
  });

  it("does not turn a nested list into a course code", () => {
    const [one] = read(
      file("1111/1", {
        courses: [course({ prerequisites: [[["TST0002"]]] })],
      }),
    );
    expect(one.courses[0].prerequisites).toEqual([]);
  });

  it.each(["", 5])("has no unit when the unit is %j", (unit) => {
    const [one] = read(file("1111/1", { courses: [course({ unit })] }));
    expect(one.courses[0].unit).toBeNull();
  });

  it("writes the code without the spaces around the slash", () => {
    expect(codes(read(file("1111  /  2")))).toEqual(["1111/2"]);
  });
});

describe("the order of the versions", () => {
  const both = (a: object, b: object) => [codes(read(a, b)), codes(read(b, a))];

  it("puts first the version in force more recently, whatever its number", () => {
    const older = file("1111/2", { effectiveFrom: 2010 });
    const newer = file("1111/1", { effectiveFrom: 2020 });
    expect(both(older, newer)).toEqual([
      ["1111/1", "1111/2"],
      ["1111/1", "1111/2"],
    ]);
  });

  it("goes by the version number, as a number, when the years do not tell", () => {
    expect(both(file("1111/9"), file("1111/10"))).toEqual([
      ["1111/10", "1111/9"],
      ["1111/10", "1111/9"],
    ]);
  });

  const curricula = read(
    file("3333/1", { degree: "ZOOTECNIA" }),
    file("2222/1", { degree: "BIOLOGIA" }),
    file("1111/1", { degree: "ÁGUAS" }),
    file("2222/2", { degree: "BIOLOGIA" }),
  );

  it("lists the degrees in Portuguese alphabetical order", () => {
    expect(codes(curricula)).toEqual(["1111/1", "2222/2", "2222/1", "3333/1"]);
  });

  it("groups the degrees in order, however the curricula come", () => {
    const degrees = degreesOf([...curricula].reverse());
    expect(
      degrees.map(({ name, versions }) => [name, codes(versions)]),
    ).toEqual([
      ["Águas", ["1111/1"]],
      ["Biologia", ["2222/2", "2222/1"]],
      ["Zootecnia", ["3333/1"]],
    ]);
  });
});

describe("what is reported as refused", () => {
  it.each([null, {}, { curricula: "x" }, { curricula: [null, 7] }])(
    "is nothing for %j",
    (data) => {
      expect(refusedIn(data)).toEqual([]);
    },
  );

  it("leaves out what has no curriculum code to name it by", () => {
    expect(refusedIn({ curricula: [{ degree: "X" }] })).toEqual([]);
  });
});
