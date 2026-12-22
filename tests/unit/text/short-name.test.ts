import { describe, expect, it } from "vitest";
import {
  narrowNames,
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

describe("narrowNames", () => {
  it.each([
    ["Estruturas", "Estrut."],
    ["Requisitos", "Requis."],
    ["Cálculo 2", "Cálculo 2"],
    ["Algor. e Progr.", "Algor. e Progr."],
    ["Eletrônica (P)", "Eletr. (P)"],
    ["Pré-Cálculo", "Pré-Cálculo"],
    ["Vídeo-Arte", "Vídeo-Arte"],
    ["Físico-Química", "Físico-Quím."],
    ["Sist. Operacio…", "Sist. Oper."],
    ["Arquit.…", "Arquit."],
    ["Probab.", "Prob."],
    ["Matem. Discreta 2", "Mat. Discr. 2"],
    ["Física Geral 1 …", "Física Geral 1"],
    ["Psiquiatria", "Psiq."],
    ["Prática (Teórica) XVIII", "Prática (Teórica) XVIII"],
  ])("cuts long words where they can be read: %s -> %s", (name, expected) => {
    expect(narrowNames([name]).get(name)).toBe(expected);
  });

  it("cuts later when two courses of the week would read the same", () => {
    const names = narrowNames(["Farmacognosia", "Farmacotécnica", "Cálculo 1"]);
    const [a, b] = [names.get("Farmacognosia"), names.get("Farmacotécnica")];
    expect(a).not.toBe(b);
    expect([a, b].every((name) => name?.startsWith("Farmac"))).toBe(true);
    expect(names.get("Cálculo 1")).toBe("Cálculo 1");
  });

  it("tells apart in the first place two names that only differ in an accent", () => {
    const [heat, mass] = shortNames([
      "TRANSFERENCIA DE CALOR",
      "TRANSFERÊNCIA DE MASSA",
    ]);
    const names = narrowNames([heat, mass]);
    expect(names.get(heat)?.toLowerCase()).not.toBe(
      names.get(mass)?.toLowerCase().normalize("NFD").replace(/\p{M}/gu, ""),
    );
    expect(mass).toMatch(/MASSA/);
  });
});
