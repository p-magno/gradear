import { describe, expect, it } from "vitest";
import { readCatalog } from "../../../../src/adapters/unb/catalog";

const source = {
  title: "Componente Curricular",
  publisher: "Universidade de Brasília, Dados Abertos",
  url: "https://dados.unb.br/dataset/componente-curricular",
  license: "CC BY",
  files: [
    {
      name: "a.csv",
      role: "names",
      publishedAt: "2025-12-17",
    },
    {
      name: "b.csv",
      role: "expressions",
      publishedAt: "2022-03-28",
    },
  ],
};
const term = {
  offering: {
    courses: [
      {
        code: "FGA0073",
        name: "ELETRÔNICA DIGITAL 1",
        unit: "FCTE",
        equivalents: [["CIC0094"]],
        prerequisites: null,
      },
    ],
  },
  catalog: {
    source,
    courses: { CIC0094: { name: "CIRCUITOS DIGITAIS", unit: "DEPTO CIC" } },
  },
};

describe("readCatalog", () => {
  it("joins the offered courses and the ones only cited", () => {
    const { courses } = readCatalog(term);
    expect(courses.get("FGA0073")).toEqual({
      code: "FGA0073",
      name: "Eletrônica Digital 1",
      unit: "FCTE",
      equivalents: [["CIC0094"]],
      prerequisites: null,
    });
    expect(courses.get("CIC0094")).toMatchObject({
      name: "Circuitos Digitais",
      unit: "DEPTO CIC",
      equivalents: null,
    });
  });

  it("gives the date of the expressions and the licence", () => {
    expect(readCatalog(term).source).toEqual({
      title: "Componente Curricular",
      publisher: "Universidade de Brasília, Dados Abertos",
      url: "https://dados.unb.br/dataset/componente-curricular",
      license: "CC BY",
      equivalencesAt: "2022-03-28",
      verified: null,
    });
  });

  it("reads the SIGAA verification metadata when present", () => {
    const verified = {
      title: "Consulta pública de componentes curriculares (SIGAA)",
      publisher: "Universidade de Brasília",
      url: "https://sigaa.unb.br/sigaa/public/componentes/busca_componentes.jsf",
      checkedAt: "2026-12-21",
      count: 46,
    };
    const withVerified = {
      ...term,
      catalog: {
        ...term.catalog,
        source: { ...source, verified },
      },
    };
    expect(readCatalog(withVerified).source?.verified).toEqual(verified);
  });

  it("returns verified as null when the verification metadata is malformed", () => {
    for (const bad of [
      null,
      {},
      {
        title: "T",
        publisher: "P",
        url: "https://x",
        checkedAt: "2026-12-21",
        count: 0,
      },
      {
        title: "T",
        publisher: "P",
        url: "https://x",
        checkedAt: "2026-12-21",
        count: 1.5,
      },
    ]) {
      const data = {
        ...term,
        catalog: { ...term.catalog, source: { ...source, verified: bad } },
      };
      expect(readCatalog(data).source?.verified).toBeNull();
    }
  });

  it("reads an old term.json, without catalogue, as nothing known", () => {
    const old = { offering: { courses: [{ code: "FGA0073", name: "X" }] } };
    const { courses, source: from } = readCatalog(old);
    expect(from).toBeNull();
    expect(courses.get("FGA0073")).toMatchObject({
      equivalents: null,
      prerequisites: null,
      unit: null,
    });
  });

  it("reads the equivalences and prerequisites of courses nobody offers", () => {
    const { courses } = readCatalog({
      offering: { courses: [] },
      catalog: {
        courses: {
          PEND1: {
            name: "PENDENTE",
            unit: "U",
            equivalents: [["Y9"]],
            prerequisites: [["P9"]],
          },
          Y9: { name: "Y", unit: "U" },
        },
      },
    });
    expect(courses.get("PEND1")).toMatchObject({
      equivalents: [["Y9"]],
      prerequisites: [["P9"]],
    });
    expect(courses.get("Y9")?.equivalents).toBeNull();
  });

  it("copes with anything else", () => {
    for (const bad of [null, 3, {}, { offering: 1, catalog: "x" }]) {
      expect(readCatalog(bad).courses.size).toBe(0);
    }
  });

  it("drops lists that are not lists of alternatives", () => {
    const { courses } = readCatalog({
      offering: {
        courses: [
          {
            code: "X1",
            name: "X",
            equivalents: [["A1"], "oops"],
            prerequisites: [[1]],
          },
        ],
      },
    });
    expect(courses.get("X1")).toMatchObject({
      equivalents: null,
      prerequisites: null,
    });
  });

  it("reads when the equivalences of a course were checked, offered or only cited", () => {
    const { courses } = readCatalog({
      offering: {
        courses: [
          { code: "FGA0073", equivalencesCheckedAt: "2026-12-21" },
          { code: "FGA0071", equivalencesCheckedAt: "yesterday" },
          { code: "FGA0313" },
        ],
      },
      catalog: {
        courses: {
          FGA0312: { name: "X", equivalencesCheckedAt: "2026-12-22" },
        },
      },
    });
    expect(courses.get("FGA0073")?.equivalencesCheckedAt).toBe("2026-12-21");
    expect(courses.get("FGA0312")?.equivalencesCheckedAt).toBe("2026-12-22");
    expect(courses.get("FGA0071")).not.toHaveProperty("equivalencesCheckedAt");
    expect(courses.get("FGA0313")).not.toHaveProperty("equivalencesCheckedAt");
  });
});
