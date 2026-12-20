import { describe, expect, it } from "vitest";
import {
  coverageOf,
  loadedUnits,
  unitLabel,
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
