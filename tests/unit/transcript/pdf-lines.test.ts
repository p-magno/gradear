import { describe, expect, it } from "vitest";
import {
  extractPdfLines,
  itemsToLines,
} from "../../../src/transcript/pdf-lines";
import { makePdf } from "../../fixtures/make-pdf";

describe("itemsToLines", () => {
  it("groups items by height and orders them from left to right", () => {
    const item = (str: string, x: number, y: number) => ({
      str,
      transform: [1, 0, 0, 1, x, y],
    });
    expect(
      itemsToLines([
        item("60", 300, 700),
        item("2024.1", 10, 700),
        item("CÁLCULO", 60, 700.4),
        item("Segunda linha", 10, 680),
        { str: "   ", transform: [1, 0, 0, 1, 5, 650] },
      ]),
    ).toEqual(["2024.1 CÁLCULO 60", "Segunda linha"]);
  });

  it("puts a higher line before a lower one", () => {
    const at = (str: string, y: number) => ({
      str,
      transform: [1, 0, 0, 1, 0, y],
    });
    expect(itemsToLines([at("baixo", 100), at("alto", 700)])).toEqual([
      "alto",
      "baixo",
    ]);
  });
});

describe("extractPdfLines", () => {
  it("reads the text lines of an invented PDF, page after page", async () => {
    const pdf = makePdf([
      ["HISTÓRICO ESCOLAR", "2024.1 CURSO INVENTADO"],
      ["Página dois"],
    ]);
    expect(await extractPdfLines(new Blob([pdf]))).toEqual([
      "HISTÓRICO ESCOLAR",
      "2024.1 CURSO INVENTADO",
      "Página dois",
    ]);
  });

  it("rejects a file that is not a PDF", async () => {
    await expect(
      extractPdfLines(new Blob(["isto não é um PDF"])),
    ).rejects.toThrow();
  });
});
