import { describe, expect, it } from "vitest";
import { parseTranscriptLines } from "../../../src/adapters/unb/transcript";

// Every name, number and course below is invented.
const THREE_LINES = [
  "Nome: MARIA INVENTADA DA SILVA Matrícula: 990000001",
  "CPF: 000.000.000-00 Data de Nascimento: 01/01/2000",
  "Curso: ENGENHARIA DE TESTES/FCTE - BACHARELADO - DIURNO Matrícula: 990000001",
  "Currículo: 9999/1 - 2020.1",
  "HISTÓRICO ESCOLAR",
  "2024.1 INTRODUÇÃO A TESTES",
  "Dr. FULANO INVENTADO (60h)",
  "09 APRTST0001 60 96,0 MS*",
  "2024.1 CÁLCULO FICTÍCIO 1",
  "MSc. BELTRANO INVENTADO (90h)",
  "02 REPMAT9001 90 40,0 II",
  "2024.2 ÁLGEBRA DE MENTIRA",
  "Dra. CICLANA INVENTADA (60h)",
  "01 MATRMAT9002 60 -- -",
  "2024.2 PROJETO IMAGINÁRIO",
  "01 TRANC TST0002 30 -- -",
  "2025.1 DISCIPLINA ANTIGA",
  "-- DISP TST0003 60 -- -",
  "2025.1 DISCIPLINA EQUIVALENTE",
  "-- CUMP TST0004 60 -- -",
];

describe("parseTranscriptLines", () => {
  it("reads the three-line layout with status glued to the code", () => {
    const { courses } = parseTranscriptLines(THREE_LINES);
    expect(courses).toStrictEqual([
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
      {
        code: "MAT9001",
        professors: ["BELTRANO INVENTADO"],
        mention: "II",
        name: "CÁLCULO FICTÍCIO 1",
        hours: 90,
        term: "2024.1",
        status: "failed",
        completed: false,
      },
      {
        code: "MAT9002",
        professors: ["CICLANA INVENTADA"],
        name: "ÁLGEBRA DE MENTIRA",
        hours: 60,
        term: "2024.2",
        status: "enrolled",
        completed: false,
      },
      {
        code: "TST0002",
        name: "PROJETO IMAGINÁRIO",
        hours: 30,
        term: "2024.2",
        status: "withdrawn",
        completed: false,
      },
      {
        code: "TST0003",
        name: "DISCIPLINA ANTIGA",
        hours: 60,
        term: "2025.1",
        status: "waived",
        completed: true,
      },
      {
        code: "TST0004",
        name: "DISCIPLINA EQUIVALENTE",
        hours: 60,
        term: "2025.1",
        status: "credited",
        completed: true,
      },
    ]);
  });

  it("reads the degree and the curriculum", () => {
    const result = parseTranscriptLines(THREE_LINES);
    expect(result.degree).toBe(
      "ENGENHARIA DE TESTES/FCTE - BACHARELADO - DIURNO",
    );
    expect(result.curriculum).toBe("9999/1 - 2020.1");
    expect(result.warnings).toEqual([]);
  });

  it("reads the professor on the data line", () => {
    const { courses, warnings } = parseTranscriptLines([
      "HISTÓRICO ESCOLAR",
      "2023.2 ESTRUTURAS DE MENTIRA",
      "Dr. FULANO INVENTADO (60h) 03 APR TST0010 60 88,0 MM",
      "DISCIPLINA DE LINHA DIRETA",
      "2023.2 * TST0011 60 02 96,0 SS APR",
    ]);
    expect(courses.map((c) => [c.code, c.name, c.status])).toEqual([
      ["TST0010", "ESTRUTURAS DE MENTIRA", "approved"],
      ["TST0011", "DISCIPLINA DE LINHA DIRETA", "approved"],
    ]);
    expect(courses[0]).toMatchObject({
      professors: ["FULANO INVENTADO"],
      mention: "MM",
    });
    expect(courses[1]).toHaveProperty("mention", "SS");
    expect(courses[1]).not.toHaveProperty("professors");
    expect(courses[1].hours).toBe(60);
    expect(warnings).toEqual([]);
  });

  function readCourse(line: string) {
    return parseTranscriptLines([
      "2024.1 TESTES EM DUPLA",
      line,
      "05 APRTST0020 60 90,0 SS",
    ]).courses[0];
  }

  it("ignores text after the last professor workload", () => {
    expect(
      readCourse("Dr. FULANO INVENTADO (60h) TURMA EXTRA").professors,
    ).toEqual(["FULANO INVENTADO"]);
  });

  it("ignores a data line prefix without a professor workload", () => {
    const { courses } = parseTranscriptLines([
      "2024.1 TESTES EM DUPLA",
      "TURMA EXTRA 05 APRTST0020 60 90,0 SS",
    ]);
    expect(courses[0].code).toBe("TST0020");
    expect(courses[0]).not.toHaveProperty("professors");
  });

  it("reads two professors", () => {
    expect(
      readCourse("Dr. FULANO INVENTADO (30h), Dra. CICLANA INVENTADA (30h)")
        .professors,
    ).toEqual(["FULANO INVENTADO", "CICLANA INVENTADA"]);
  });

  it.each(["MSc.", "Me.", "Ma.", "Esp.", "Prof.", "Profa.", "Dr.", "Dra.", ""])(
    "strips titles: %s",
    (title) => {
      expect(readCourse(`${title} FULANO INVENTADO (60h)`).professors).toEqual([
        "FULANO INVENTADO",
      ]);
    },
  );

  it.each([
    ["MS*", "MS"],
    ["SS#", "SS"],
    ["MIe", "MI"],
    ["SR", "SR"],
  ])("drops the mark of the mention: %s", (raw, expected) => {
    const { courses } = parseTranscriptLines([
      "2024.1 TESTES",
      `05 APRTST0020 60 90,0 ${raw}`,
    ]);
    expect(courses[0].mention).toBe(expected);
  });

  it("never takes a personal line as a professor", () => {
    expect(readCourse("Nome: MARIA INVENTADA (60h)")).not.toHaveProperty(
      "professors",
    );
    expect(readCourse("DISCENTE MARIA INVENTADA (60h)")).not.toHaveProperty(
      "professors",
    );
  });

  it("is linear on a long professor line", () => {
    const line = "(60h)x".repeat(50_000);
    const start = performance.now();
    readCourse(line);
    expect(performance.now() - start).toBeLessThan(1000);
  });

  it("accepts a code with a trailing letter, a slash in the term and a wrapped name", () => {
    const { courses } = parseTranscriptLines([
      "HISTÓRICO ESCOLAR",
      "2022/1 NOME MUITO LONGO DE",
      "DISCIPLINA INVENTADA",
      "01 APR TSTA0100A 45 90,0 SS",
    ]);
    expect(courses).toMatchObject([
      {
        code: "TSTA0100A",
        name: "NOME MUITO LONGO DE DISCIPLINA INVENTADA",
        term: "2022.1",
      },
    ]);
  });

  it("warns about an unknown status and keeps the course as not completed", () => {
    const { courses, warnings } = parseTranscriptLines([
      "HISTÓRICO ESCOLAR",
      "2024.1 DISCIPLINA ESTRANHA",
      "01 XYZ TST0020 60 -- -",
    ]);
    expect(courses).toMatchObject([
      { code: "TST0020", status: "unknown", completed: false },
    ]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("XYZ");
    expect(warnings[0]).toContain("TST0020");
  });

  it("warns about a course line whose code it cannot read", () => {
    const { courses, warnings } = parseTranscriptLines([
      "HISTÓRICO ESCOLAR",
      "2024.1 DISCIPLINA SEM CÓDIGO",
      "01 APR 60 90,0 SS",
      "2024.1 OUTRA",
      "01 APR TST0030 60 90,0 SS",
    ]);
    expect(courses.map((c) => c.code)).toEqual(["TST0030"]);
    expect(warnings).toHaveLength(1);
    expect(warnings[0]).toContain("DISCIPLINA SEM CÓDIGO");
  });

  it("warns when a course is left unfinished at the end", () => {
    const { warnings } = parseTranscriptLines([
      "HISTÓRICO ESCOLAR",
      "2024.1 ÚLTIMA SEM DADOS",
    ]);
    expect(warnings).toHaveLength(1);
  });

  it("warns about a direct line with no name before it", () => {
    const { courses, warnings } = parseTranscriptLines([
      "HISTÓRICO ESCOLAR",
      "2023.2 * TST0040 60 02 96,0 SS APR",
    ]);
    expect(courses).toMatchObject([{ code: "TST0040", name: "" }]);
    expect(warnings).toHaveLength(1);
  });

  it("warns about a course line with no term line and about a status glued to an unknown word", () => {
    const { courses, warnings } = parseTranscriptLines([
      "HISTÓRICO ESCOLAR",
      "01 APRTST0050 60 90,0 SS",
      "2024.1 DISCIPLINA GRUDADA",
      "01 ZZZTST0051 60 90,0 SS",
    ]);
    expect(courses).toEqual([]);
    expect(warnings).toHaveLength(2);
    expect(warnings[1]).toContain("ZZZTST0051");
  });

  it("returns an empty list, with the heading, for a student with no courses", () => {
    const result = parseTranscriptLines(["HISTÓRICO ESCOLAR", "Curso: X"]);
    expect(result.courses).toEqual([]);
    expect(result.degree).toBe("X");
  });

  it("refuses a document that is not a transcript", () => {
    expect(() =>
      parseTranscriptLines(["Receita de bolo", "2 ovos", "1 xícara de leite"]),
    ).toThrow(/histórico|transcript/i);
    expect(() => parseTranscriptLines([])).toThrow();
  });

  it("never puts student identifiers or attendance in the result", () => {
    const result = parseTranscriptLines([
      ...THREE_LINES,
      "Aluno(a): OUTRO NOME INVENTADO",
      "IRA: 8,1234 MP: 7,9",
      "Nota: 9,5 Nascimento: 02/02/2001",
    ]);
    const text = JSON.stringify(result);
    for (const personal of [
      "MARIA",
      "SILVA",
      "990000001",
      "000.000.000-00",
      "01/01/2000",
      "OUTRO NOME",
      "8,1234",
      "96,0",
    ]) {
      expect(text).not.toContain(personal);
    }
    expect(Object.keys(result).sort()).toEqual([
      "courses",
      "curriculum",
      "degree",
      "equivalences",
      "pending",
      "warnings",
    ]);
    const allowedKeys = [
      "code",
      "completed",
      "hours",
      "mention",
      "name",
      "professors",
      "status",
      "term",
    ];
    for (const course of result.courses) {
      expect(allowedKeys).toEqual(expect.arrayContaining(Object.keys(course)));
    }
  });
});

describe("lines found in a real transcript", () => {
  const read = (...lines: string[]) =>
    parseTranscriptLines(["Histórico Escolar", ...lines]);

  it("reads a credited course that has code and name on one line", () => {
    const { courses, warnings } = read(
      "2031.2 # TST0101 IDIOMA INVENTADO 3 90 -- -- - CUMP",
    );
    expect(courses).toEqual([
      {
        code: "TST0101",
        name: "IDIOMA INVENTADO 3",
        hours: 90,
        term: "2031.2",
        status: "credited",
        completed: true,
      },
    ]);
    expect(warnings).toEqual([]);
  });
  it("reads an enrolled course that has code and name on one line", () => {
    expect(
      read("2031.2 TST0108 CURSO INVENTADO 60 02 100,0 - MATR").courses,
    ).toMatchObject([
      { code: "TST0108", name: "CURSO INVENTADO", hours: 60, completed: false },
    ]);
  });
  it.each(["*", "#", "e", "&", "@", "§", "%"])(
    "accepts the mark %s between the term and the code",
    (mark) => {
      const { courses, warnings } = read(
        "CURSO INVENTADO",
        `2031.2 ${mark} TST0102 60 02 100,0 - MATR`,
      );
      expect(courses).toMatchObject([
        { code: "TST0102", name: "CURSO INVENTADO", status: "enrolled" },
      ]);
      expect(warnings).toEqual([]);
    },
  );
  it("reads the mandatory courses still pending", () => {
    expect(
      read(
        "TST0103 CURSO PENDENTE 1 60 h",
        "TST0104 CURSO EM ANDAMENTO Matriculado 90 h",
      ).pending,
    ).toEqual([
      { code: "TST0103", name: "CURSO PENDENTE 1", hours: 60, enrolled: false },
      {
        code: "TST0104",
        name: "CURSO EM ANDAMENTO",
        hours: 90,
        enrolled: true,
      },
    ]);
  });
  it("reads which course was fulfilled by another", () => {
    expect(
      read("Cumpriu TST0105 - CURSO A (60h) através de TST0106 - CURSO B (60h)")
        .equivalences,
    ).toEqual([{ fulfilled: "TST0105", name: "CURSO A", by: "TST0106" }]);
    expect(
      read("Cumpriu TST0105 através de TST0106 - CURSO B (60h)").equivalences,
    ).toEqual([{ fulfilled: "TST0105", by: "TST0106" }]);
  });
  it("reads the name of a fulfilled course that has parentheses", () => {
    expect(
      read(
        "Cumpriu TST0105 - CURSO A (TEORIA) (60h) através de TST0106 - CURSO B (60h)",
      ).equivalences[0].name,
    ).toBe("CURSO A (TEORIA)");
    expect(read("Cumpriu TST0105 - CURSO A (60h)").equivalences).toEqual([]);
  });
  it("reads a hostile equivalence line in a blink", () => {
    const line = `Cumpriu TST0105 - ${"(60h)x".repeat(50_000)}`;
    const start = performance.now();
    read(line);
    expect(performance.now() - start).toBeLessThan(500);
  });
  it.each([
    "CPF: 000.000.000-00",
    "000.000.000-00",
    "Matrícula 000000000",
    "Nascimento: 01/01/2000",
  ])("never takes a personal line as the name of a course: %s", (personal) => {
    const { courses, warnings } = parseTranscriptLines([
      "HISTÓRICO ESCOLAR",
      personal,
      "2031.1 TST0001 60 02 96,0 MS APR",
    ]);
    expect(courses[0].name).toBe("");
    expect(warnings).toEqual(["No name found for TST0001 (2031.1)."]);
  });
  it("never copies a line it could not place into a warning", () => {
    expect(read("09 APRTST0107 60 96,0 MS*").warnings).toEqual([
      "Course line without a term line; it was not read.",
    ]);
  });
});
