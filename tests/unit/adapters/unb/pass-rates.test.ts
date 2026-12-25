import { describe, expect, it } from "vitest";
import {
  describeCoursePassRate,
  describePassRate,
  describePercentage,
  describeTerm,
  readPassRates,
} from "../../../../src/adapters/unb/pass-rates";

const course = "TST0001";
const professor = "TÉSTE A";
const provisional = {
  course,
  professor,
  students: 5,
  passed: 4,
  provisional: true,
  usualSeats: 25,
};
const official = {
  course,
  professor: "teste a",
  students: 1,
  passed: 0,
  provisional: false,
  source: "UnB",
};
const file = (...rates: unknown[]) => ({
  schemaVersion: 1,
  collectedAt: "2026-12-21",
  rates,
});

describe("readPassRates", () => {
  it.each([
    null,
    undefined,
    {},
    { ...file(official), schemaVersion: 2 },
    { ...file(official), collectedAt: null },
    file(),
    { ...file(), rates: {} },
  ])("returns an empty reader for %j", (input) => {
    const rates = readPassRates(input);
    expect(rates.of(course, professor)).toBeUndefined();
    expect(rates.ofCourse(course)).toBeUndefined();
  });

  it.each([
    { students: 4, usualSeats: 10 },
    { usualSeats: 30 },
    { usualSeats: undefined },
    { usualSeats: 0 },
    { usualSeats: -1 },
    { usualSeats: Infinity },
    { usualSeats: "25" },
    { professor: null },
    { professor: " " },
  ])("rejects provisional data with %j", (changes) => {
    const rates = readPassRates(file({ ...provisional, ...changes }));
    expect(rates.of(course, professor)).toBeUndefined();
    expect(rates.of(course, "")).toBeUndefined();
    expect(rates.ofCourse(course)).toBeUndefined();
  });

  it("accepts exactly five students at 20% and normalizes names", () => {
    const rates = readPassRates(file(provisional));
    expect(rates.of(course, " teste  a ")).toEqual({
      rate: 0.8,
      students: 5,
      passed: 4,
      provisional: true,
    });
    expect(rates.of("TST0002", professor)).toBeUndefined();
  });

  it.each([
    [official, provisional],
    [provisional, official],
  ])("prefers official figures in either order (%#)", (first, second) => {
    expect(readPassRates(file(first, second)).of(course, professor)).toEqual({
      rate: 0,
      students: 1,
      passed: 0,
      provisional: false,
      source: "UnB",
    });
  });

  it("keeps course figures separate from professor figures", () => {
    const row = { ...official, professor: null };
    const rates = readPassRates(file(null, row, provisional));
    expect(rates.ofCourse(course)?.rate).toBe(0);
    expect(rates.of(course, professor)?.rate).toBe(0.8);
    expect(readPassRates(file(row)).of(course, professor)).toBeUndefined();
  });

  it("keeps the withdrawals of a source that counts them", () => {
    const row = { ...official, professor: null, students: 40, passed: 20 };
    const withdrawals = (withdrawn?: unknown) =>
      readPassRates(file({ ...row, withdrawn })).ofCourse(course);
    expect(withdrawals(5)?.withdrawn).toBe(5);
    expect(withdrawals(0)?.withdrawn).toBe(0);
    expect(withdrawals(20)?.withdrawn).toBe(20);
    expect(withdrawals()).toEqual({
      rate: 0.5,
      students: 40,
      passed: 20,
      provisional: false,
      source: "UnB",
    });
    for (const broken of [21, -1, 1.5, "5", null]) {
      expect(withdrawals(broken)).toBeUndefined();
    }
  });

  it.each([
    { students: 0 },
    { students: 1.5 },
    { students: undefined },
    { passed: -1 },
    { passed: 2 },
    { passed: NaN },
    { passed: "0" },
    { provisional: undefined },
    { source: 42 },
    { professor: " " },
    { professor: 42 },
    { course: " " },
  ])("skips invalid rows with %j", (changes) => {
    const row = { ...official, ...changes };
    const rates = readPassRates(file(row));
    expect(rates.of(row.course, String(row.professor))).toBeUndefined();
    expect(rates.ofCourse(row.course)).toBeUndefined();
  });
});

describe("pass rate labels", () => {
  const rate = { rate: 7 / 9, students: 9, passed: 7, provisional: true };
  it("rounds percentages and shows sample sizes", () => {
    expect(describePassRate(rate)).toBe(
      "Aprovação 78% · provisório · 9 alunos",
    );
    expect(describePassRate({ ...official, rate: 0 })).toBe(
      "Aprovação 0% · 1 aluno · oficial · UnB",
    );
    expect(describePassRate({ ...rate, provisional: false })).toBe(
      "Aprovação 78% · 9 alunos · oficial · UnB",
    );
  });
  it.each([
    ["59,6%", 28, 47],
    ["59,5%", 119, 200],
    ["59,9%", 5_999, 10_000],
    ["59%", 5_949, 10_000],
    ["60%", 6_000, 10_000],
    ["60%", 6_049, 10_000],
    ["70%", 695, 1_000],
  ])(
    "rounds, but never up to the cut of the difficulty: %s",
    (shown, passed, students) => {
      const figure = { rate: passed / students, students, passed };
      const text = `${shown} · ${students} alunos · oficial · UnB`;
      expect(describeCoursePassRate({ ...figure, provisional: false })).toBe(
        `Aprovação na disciplina: ${text}`,
      );
      expect(describePassRate({ ...figure, provisional: false })).toBe(
        `Aprovação ${text}`,
      );
    },
  );
  it("counts enrollments and says that the withdrawals are among them", () => {
    const six = {
      rate: 44 / 138,
      students: 138,
      passed: 44,
      withdrawn: 19,
      provisional: false,
      source: "2023.1 a 2025.2",
    };
    expect(describeCoursePassRate(six)).toBe(
      "Aprovação na disciplina: 32% · 44 de 138 matrículas, incluindo 19 trancamentos · oficial · UnB · 2023.1 a 2025.2",
    );
    expect(describeCoursePassRate({ ...six, withdrawn: 1 })).toContain(
      "matrículas, incluindo 1 trancamento ·",
    );
    expect(describeCoursePassRate({ ...six, withdrawn: 0 })).toContain(
      "matrículas, incluindo 0 trancamentos ·",
    );
    expect(describePassRate(six)).toBe(
      "Aprovação 32% · 44 de 138 matrículas, incluindo 19 trancamentos · oficial · UnB · 2023.1 a 2025.2",
    );
  });
  it("credits UnB once and preserves extra attribution", () => {
    const figure = { ...rate, provisional: false, source: "UnB" };
    expect(describeCoursePassRate(figure)).toBe(
      "Aprovação na disciplina: 78% · 9 alunos · oficial · UnB",
    );
    expect(
      describeCoursePassRate({
        ...figure,
        source: "UnB (LAI · Tamburetei, 2024–2025)",
      }),
    ).toBe(
      "Aprovação na disciplina: 78% · 9 alunos · oficial · UnB (LAI · Tamburetei, 2024–2025)",
    );
    expect(describeCoursePassRate({ ...figure, source: "Tamburetei" })).toBe(
      "Aprovação na disciplina: 78% · 9 alunos · oficial · UnB · Tamburetei",
    );
    expect(describeCoursePassRate({ ...figure, source: "2022.1" })).toBe(
      "Aprovação na disciplina: 78% · 9 alunos · oficial · UnB · 2022.1",
    );
  });
});

describe("percentages without the number of students", () => {
  const failed = {
    course,
    measure: "failed",
    source: "pedido 1",
    terms: [
      { term: "2024.1", percent: 18.24 },
      { term: "2025.1", percent: 49.77 },
      { term: "2024.2", percent: 44.59 },
    ],
  };
  const read = (...percentages: unknown[]) =>
    readPassRates({ ...file(official), percentages });

  it("gives them by term, the newest first, and never as a rate", () => {
    const rates = read(failed);
    expect(rates.percentagesOf(course)).toEqual({
      ...failed,
      terms: [
        { term: "2025.1", percent: 49.77 },
        { term: "2024.2", percent: 44.59 },
        { term: "2024.1", percent: 18.24 },
      ],
    });
    expect(rates.ofCourse(course)).toBeUndefined();
    expect(rates.of(course, professor)?.students).toBe(1);
    expect(rates.percentagesOf("TST0002")).toBeUndefined();
  });

  it("keeps what the document leaves unsaid", () => {
    expect(
      read({ ...failed, note: "Sem campus." }).percentagesOf(course),
    ).toEqual(expect.objectContaining({ note: "Sem campus." }));
  });

  it("reads a file without the list, or with something else in its place", () => {
    expect(readPassRates(file(official)).percentagesOf(course)).toBeUndefined();
    for (const percentages of [null, {}, "x"]) {
      const rates = readPassRates({ ...file(official), percentages });
      expect(rates.percentagesOf(course)).toBeUndefined();
      expect(rates.of(course, professor)).toBeDefined();
    }
  });

  it.each([
    { course: " " },
    { course: 1 },
    { measure: "approved" },
    { measure: undefined },
    { source: " " },
    { source: undefined },
    { note: 1 },
    { terms: [] },
    { terms: undefined },
    { terms: [null] },
    { terms: [{ term: "2024", percent: 10 }] },
    { terms: [{ term: "2024.1 a 2025.1", percent: 10 }] },
    { terms: [{ term: "2024.1", percent: -0.1 }] },
    { terms: [{ term: "2024.1", percent: 100.1 }] },
    { terms: [{ term: "2024.1", percent: NaN }] },
    { terms: [{ term: "2024.1", percent: "10" }] },
    { terms: [...failed.terms, { term: "2023.2" }] },
  ])("skips a broken one: %j", (changes) => {
    const row = { ...failed, ...changes };
    expect(read(null, row).percentagesOf(String(row.course))).toBeUndefined();
  });

  it("accepts nobody and everybody", () => {
    const terms = [
      { term: "2024.2", percent: 100 },
      { term: "2024.1", percent: 0 },
    ];
    expect(read({ ...failed, terms }).percentagesOf(course)?.terms).toEqual(
      terms,
    );
  });

  it("says which of the two it is, the term and that the students are not told", () => {
    const term = { term: "2025.1", percent: 49.77 };
    expect(describePercentage("failed", term)).toBe(
      "Reprovação na disciplina em 2025.1: 50% · a UnB não informou quantos estudantes · oficial · UnB",
    );
    expect(describePercentage("passed", term)).toBe(
      "Aprovação na disciplina em 2025.1: 50% · a UnB não informou quantos estudantes · oficial · UnB",
    );
    expect(
      describePercentage("passed", { term: "2024.0", percent: 66 }),
    ).toContain("Aprovação na disciplina no verão de 2024 (2024.0): 66%");
  });

  it("tells the summer term in words in the list", () => {
    expect(describeTerm({ term: "2024.2", percent: 44.59 })).toBe(
      "2024.2: 45%",
    );
    expect(describeTerm({ term: "2024.0", percent: 66 })).toBe(
      "Verão de 2024 (2024.0): 66%",
    );
  });
});
