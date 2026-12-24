import { describe, expect, it } from "vitest";
import {
  parseTranscriptLines,
  readTranscript,
} from "../../../../src/adapters/unb/transcript";
import { extractPdfLines } from "../../../../src/transcript/pdf-lines";

// Every name, number and course below is invented.
const read = (...lines: string[]) =>
  parseTranscriptLines(["HISTÓRICO ESCOLAR", ...lines]);

describe("equivalence lines that are not complete", () => {
  it.each([
    "Cumpriu TSTA0105 - CURSO A (60h)",
    "Cumpriu TST0105 - CURSO A (60h) através de aproveitamento de estudos",
  ])("claims no equivalence from: %s", (line) => {
    expect(read(line).equivalences).toEqual([]);
  });

  it.each([
    "Cumpriu TST0105 EM PARTE (60h) através de TST0106 - CURSO B (60h)",
    "Cumpriu TST0105 - CURSO A através de TST0106 - CURSO B (60h)",
  ])("gives no name it cannot read whole: %s", (line) => {
    expect(read(line).equivalences).toStrictEqual([
      { fulfilled: "TST0105", by: "TST0106" },
    ]);
  });
});

describe("professor names", () => {
  const professors = (line: string) =>
    read("2031.1 CURSO INVENTADO", line, "05 APRTST0020 60 90,0 SS").courses[0]
      .professors;

  it("reads two professors joined by 'e'", () => {
    expect(
      professors("FULANO INVENTADO (30h) e Dra. CICLANA INVENTADA (30h)"),
    ).toEqual(["FULANO INVENTADO", "CICLANA INVENTADA"]);
  });

  it.each([
    "TURMA A, FULANO INVENTADO (60h)",
    "FULANO e CICLANA (60h)",
    "2 FULANO INVENTADO (60h)",
    "FULANO INVENTADO - remoto (60h)",
  ])("invents no professor out of: %s", (line) => {
    expect(professors(line)).toBeUndefined();
  });
});

describe("layout of the extracted text", () => {
  it("ignores extra, leading, trailing and non-breaking spaces", () => {
    const { courses, equivalences } = read(
      "  2031.1   CURSO\u00a0 INVENTADO  ",
      " 05  APRTST0020   60  90,0  SS ",
      "Cumpriu\u00a0TST0105 através de\u00a0TST0106 - CURSO B (60h)",
    );
    expect(courses).toMatchObject([
      { code: "TST0020", name: "CURSO INVENTADO" },
    ]);
    expect(equivalences).toEqual([{ fulfilled: "TST0105", by: "TST0106" }]);
  });

  it("finds the name of a course across a blank line", () => {
    const { courses } = read(
      "CURSO INVENTADO",
      "   ",
      "2031.1 TST0001 60 02 96,0 MS APR",
    );
    expect(courses[0].name).toBe("CURSO INVENTADO");
  });

  it("leaves the name empty when nothing comes before the first line", () => {
    const { courses } = parseTranscriptLines([
      "2031.1 TST0001 60 02 96,0 MS APR",
    ]);
    expect(courses[0].name).toBe("");
  });

  it("does not glue a note in lower case to the name of a course", () => {
    const { courses } = read(
      "2031.1 CURSO INVENTADO",
      "turma remota",
      "05 APRTST0020 60 90,0 SS",
    );
    expect(courses[0].name).toBe("CURSO INVENTADO");
  });

  it("does not give the data of a later line to a course cut by another one", () => {
    const { courses, warnings } = read(
      "2031.1 CURSO SEM DADOS",
      "2031.1 TST0001 60 02 96,0 MS APR",
      "05 APRTST0020 60 90,0 SS",
    );
    expect(courses.map((course) => course.code)).toEqual(["TST0001"]);
    expect(warnings).toContainEqual(expect.stringContaining("CURSO SEM DADOS"));
  });
});

describe("an unreadable file", () => {
  it("keeps the reason the PDF could not be read", async () => {
    const file = new Blob(["texto qualquer"]);
    const original: Error = await extractPdfLines(file).catch((error) => error);
    expect(original.message).not.toBe("");
    await expect(readTranscript(file)).rejects.toMatchObject({
      cause: { name: original.name, message: original.message },
    });
  });
});
