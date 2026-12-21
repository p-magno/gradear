import { describe, expect, it } from "vitest";
import {
  NotATranscriptError,
  readTranscript,
} from "../../../src/adapters/unb/transcript";
import { makePdf } from "../../fixtures/make-pdf";

describe("readTranscript", () => {
  it("reads an invented transcript PDF end to end", async () => {
    const pdf = makePdf([
      [
        "Nome: ALUNO INVENTADO Matrícula: 990000002",
        "Curso: CURSO DE TESTES - BACHARELADO",
        "HISTÓRICO ESCOLAR",
        "2024.1 INTRODUÇÃO A TESTES",
        "Dr. FULANO INVENTADO (60h)",
        "09 APRTST0001 60 96,0 MS",
      ],
    ]);
    const result = await readTranscript(new Blob([pdf]));
    expect(result).toEqual({
      courses: [
        {
          code: "TST0001",
          professors: ["FULANO INVENTADO"],
          mention: "MS",
          name: "INTRODUÇÃO A TESTES",
          hours: 60,
          term: "2024.1",
          status: "approved",
          completed: true,
        },
      ],
      pending: [],
      equivalences: [],
      degree: "CURSO DE TESTES - BACHARELADO",
      warnings: [],
    });
  });

  it("raises NotATranscriptError for a PDF that is not a transcript", async () => {
    const pdf = makePdf([["Receita de bolo", "2 ovos"]]);
    await expect(readTranscript(new Blob([pdf]))).rejects.toBeInstanceOf(
      NotATranscriptError,
    );
  });

  it("raises NotATranscriptError for a file that is not a PDF", async () => {
    await expect(
      readTranscript(new Blob(["texto qualquer"])),
    ).rejects.toBeInstanceOf(NotATranscriptError);
  });
});
