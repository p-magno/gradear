import { describe, expect, it } from "vitest";
import {
  narrowName,
  shortName,
  shortNames,
} from "../../../src/text/short-name";

describe("shortName", () => {
  it.each([
    ["Estruturas de Dados 1", "Estruturas 1"],
    ["Probabilidade e Estatística Aplicado a Engenharia", "Probab. e Estat."],
    ["Teoria de Eletrônica Digital 1", "Eletr. Digital 1 (T)"],
    ["Laboratório de Eletrônica Digital 1", "Eletr. Digital 1 (L)"],
    ["Cálculo 1", "Cálculo 1"],
    ["Física 2", "Física 2"],
    ["Álgebra Linear", "Álgebra Linear"],
  ])("%s -> %s", (name, expected) => {
    expect(shortName(name)).toBe(expected);
  });

  it("keeps every result within about 16 characters before the marker", () => {
    const names = [
      "Introdução à Engenharia de Software",
      "Fundamentos de Sistemas Operacionais Distribuídos",
      "Métodos de Programação Orientada a Objetos 2",
      "Circuitos Elétricos e Fotônica Aplicados",
    ];
    for (const name of names) {
      expect(shortName(name).length).toBeLessThanOrEqual(16);
      expect(shortName(name).length).toBeGreaterThan(3);
    }
  });

  it.each([
    ["Estruturas", "Estrut."],
    ["Requisitos", "Requis."],
    ["Cálculo 2", "Cálculo 2"],
    ["Algor. e Progr.", "Algor. e Progr."],
    ["Eletrônica (P)", "Eletr. (P)"],
  ])("cuts long words for a narrow column: %s -> %s", (name, expected) => {
    expect(narrowName(name)).toBe(expected);
  });

  it("collapses whitespace", () => {
    expect(shortName("  Cálculo   1 ")).toBe("Cálculo 1");
  });
});

describe("shortNames", () => {
  it("never repeats a name among the chosen ones", () => {
    const result = shortNames([
      "Estruturas de Dados 1",
      "Estruturas de Dados 1",
      "Estruturas de Programas 1",
    ]);
    expect(new Set(result).size).toBe(3);
  });

  it("keeps order and the plain result when nothing repeats", () => {
    expect(shortNames(["Cálculo 1", "Estruturas de Dados 1"])).toEqual([
      "Cálculo 1",
      "Estruturas 1",
    ]);
  });
});
