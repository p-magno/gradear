import { describe, expect, it } from "vitest";
import {
  coverageOf,
  loadedUnits,
  unitLabel,
  unitsInCurricula,
} from "../../../src/equivalents/units";

describe("loadedUnits", () => {
  it("are the units of the courses the offering has", () => {
    const loaded = loadedUnits({
      courses: [{ unit: "FCTE" }, { unit: "CIC" }, { unit: null }, {}],
    });
    expect([...loaded].sort()).toEqual(["CIC", "FCTE"]);
  });
});

describe("coverageOf", () => {
  const loaded = new Set(["FCTE"]);
  it.each([
    ["FCTE", "loaded"],
    ["INSTITUTO DE FÍSICA", "not-loaded"],
    [null, "unknown"],
    [undefined, "unknown"],
    ["", "unknown"],
  ])("a course of the unit %j is %s", (unit, coverage) => {
    expect(coverageOf(unit, loaded)).toBe(coverage);
  });
});

describe("unitLabel", () => {
  it.each([
    ["INSTITUTO DE FÍSICA", "Física"],
    ["DEPARTAMENTO DE MATEMÁTICA", "Matemática"],
    ["FACULDADE DA CEILÂNDIA", "Ceilândia"],
    [
      "CENTRO DE DESENVOLVIMENTO SUSTENTÁVEL",
      "Centro de Desenvolvimento Sustentável",
    ],
  ])("writes %s as %s", (unit, label) => {
    expect(unitLabel(unit)).toBe(label);
  });
});

describe("unitsInCurricula", () => {
  const curricula = [
    {
      courses: [
        { code: "A", unit: "FCTE" },
        { code: "B", unit: "IE" },
        { code: "C", unit: null },
        { code: "D" },
      ],
    },
    {
      courses: [
        { code: "E", unit: "IL" },
        { code: "F", unit: "FCTE" },
      ],
    },
  ];
  it("tells the units with a course on offer, each once", () => {
    expect(
      unitsInCurricula(curricula, new Set(["A", "C", "D", "E", "F"])),
    ).toEqual(new Set(["FCTE", "IL"]));
  });
  it("tells none when nothing is on offer", () => {
    expect(unitsInCurricula(curricula, new Set())).toEqual(new Set());
  });
});

describe("coverageOf with no unit known to be loaded", () => {
  it("does not know what is missing", () => {
    expect(coverageOf("FCTE", new Set())).toBe("unknown");
    expect(coverageOf(null, new Set())).toBe("unknown");
  });
});
