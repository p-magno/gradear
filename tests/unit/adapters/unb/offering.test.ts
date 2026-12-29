import { readFileSync } from "node:fs";
import { describe, expect, it } from "vitest";
import { readOffering } from "../../../../src/adapters/unb/offering";

const section = {
  id: "01",
  professors: ["FULANA DE TESTE"],
  meetingTimes: "24T23",
  campus: "gama",
  room: "S1",
  seats: { offered: 40, taken: 3 },
};
const course = {
  code: "TST0001",
  name: "ALGORITMOS DE TESTE",
  hours: 60,
  sections: [section],
};
const file = (...courses: unknown[]) => ({
  schemaVersion: 1,
  university: "unb",
  term: "2027.1",
  collectedAt: "2026-12-19",
  courses,
});

describe("readOffering", () => {
  it("turns the published file into courses the engine understands", () => {
    const { courses, ...about } = readOffering(file(course));
    expect(about).toEqual({
      term: "2027.1",
      collectedAt: "2026-12-19",
      skipped: [],
      unplaced: {},
    });
    expect(courses).toMatchObject([
      {
        code: "TST0001",
        name: "Algoritmos de Teste",
        credits: 4,
        sections: [
          {
            course: "TST0001",
            id: "01",
            campus: "gama",
            room: "S1",
            professors: ["FULANA DE TESTE"],
            seats: { offered: 40, taken: 3 },
            week: [0b11000000, 0, 0b11000000, 0, 0, 0],
          },
        ],
      },
    ]);
  });
  it("sets apart the sections with no hours and says which they are", () => {
    const { courses, skipped, unplaced } = readOffering(
      file({
        ...course,
        sections: [
          section,
          { ...section, id: "02", meetingTimes: "" },
          { ...section, id: "03", meetingTimes: "" },
        ],
      }),
    );
    expect(courses[0].sections.map((s) => s.id)).toEqual(["01"]);
    expect(skipped).toEqual([
      "TST0001 turma 02: sem horário publicado",
      "TST0001 turma 03: sem horário publicado",
    ]);
    expect(unplaced).toEqual({ TST0001: ["02", "03"] });
  });
  it("sets apart a course whose workload is unknown, since it has no credits", () => {
    const { courses, skipped, unplaced } = readOffering(
      file({ ...course, hours: null }),
    );
    expect(courses).toEqual([]);
    expect(unplaced).toEqual({ TST0001: ["01"] });
    expect(skipped).toEqual(["TST0001: carga horária desconhecida"]);
  });
  it.each([
    null,
    {},
    { ...file(course), schemaVersion: 2 },
    { ...file(course), university: "usp" },
    { ...file(), courses: "none" },
  ])("refuses a file that is not an offering of version 1: %o", (json) => {
    expect(() => readOffering(json)).toThrow(/offering/i);
  });
  it("refuses an unknown meeting time instead of hiding a clash", () => {
    const wrong = { ...section, meetingTimes: "2T7" };
    expect(() => readOffering(file({ ...course, sections: [wrong] }))).toThrow(
      '"2T7"',
    );
  });
  it("reads the sample published with the code", () => {
    const sample = JSON.parse(
      readFileSync("data/sample/offering.json", "utf8"),
    );
    const { courses, skipped } = readOffering(sample);
    expect(courses).toHaveLength(12);
    expect(skipped).toEqual([]);
  });
});

describe("course names", () => {
  it.each([
    ["ESTRUTURAS DE DADOS 1", "Estruturas de Dados 1"],
    [
      "INTRODUÇÃO À INTELIGÊNCIA ARTIFICIAL",
      "Introdução à Inteligência Artificial",
    ],
    ["CÁLCULO II E GEOMETRIA", "Cálculo II e Geometria"],
  ])("%s becomes %s", (shouted, name) => {
    expect(
      readOffering(file({ ...course, name: shouted })).courses[0].name,
    ).toBe(name);
  });
});

describe("readOffering period", () => {
  const read = (extra: object) =>
    readOffering(file({ ...course, sections: [{ ...section, ...extra }] }))
      .courses[0].sections[0];
  it("keeps the period of a part-term section", () => {
    const period = { start: "2027-03-15", end: "2027-05-11" };
    expect(read({ period }).period).toEqual(period);
  });
  it("leaves it out when absent", () => {
    expect(read({})).not.toHaveProperty("period");
  });
  it.each([
    { start: "2027-05-11", end: "2027-03-15" },
    { start: "15/03", end: "11/05" },
    { start: "2027-02-30", end: "2027-05-11" },
    { start: "2027-03-15" },
    "2027-03-15",
    null,
  ])("ignores a period it cannot trust: %j", (period) => {
    expect(read({ period })).not.toHaveProperty("period");
  });
});
