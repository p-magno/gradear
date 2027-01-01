import { describe, expect, it } from "vitest";
import { readCatalog } from "../../../src/adapters/unb/catalog";
import { publishCatalog } from "../../../scripts/publish-catalog.mts";

const source = {
  title: "Componente Curricular",
  publisher: "Universidade de Brasília, Dados Abertos",
  url: "https://dados.unb.br/dataset/componente-curricular",
  license: "CC BY",
  files: [
    {
      name: "componente_curricular-2022-03-28.csv",
      role: "expressions",
      publishedAt: "2022-03-28",
    },
  ],
};
const component = (
  code: string,
  extra: Partial<Record<string, unknown>> = {},
) => ({
  code,
  name: `NAME ${code}`,
  unit: `UNIT ${code}`,
  hours: 60,
  equivalents: [],
  prerequisites: [],
  corequisites: [],
  ...extra,
});
const file = (...components: unknown[]) => ({
  schemaVersion: 1,
  university: "unb",
  source,
  components,
});
const verifiedSource = {
  title: "Consulta pública de componentes curriculares (SIGAA)",
  publisher: "Universidade de Brasília",
  url: "https://sigaa.unb.br/sigaa/public/componentes/busca_componentes.jsf",
};
const verifiedComponent = (
  code: string,
  extra: Partial<Record<string, unknown>> = {},
) => ({
  code,
  name: `NAME ${code}`,
  unit: "FACULDADE DO GAMA",
  hours: 60,
  equivalents: [],
  expression: "",
  checkedAt: "2026-12-21",
  degree: "6360/2",
  ...extra,
});
const verifiedFile = (...components: unknown[]) => ({
  schemaVersion: 1,
  university: "unb",
  source: verifiedSource,
  components,
});
const offering = (...codes: string[]) => ({
  schemaVersion: 1,
  university: "unb",
  term: "2027.1",
  collectedAt: "2026-12-19",
  courses: codes.map((code) => ({
    code,
    name: code,
    hours: 60,
    sections: [],
  })),
});

describe("publishCatalog", () => {
  it("puts unit, equivalents and prerequisites on each offered course", () => {
    const { offering: out } = publishCatalog(
      offering("X1"),
      file(
        component("X1", {
          equivalents: [["Y1"]],
          prerequisites: [["P1", "P2"]],
        }),
      ),
    );
    expect(out.courses[0]).toMatchObject({
      code: "X1",
      unit: "UNIT X1",
      equivalents: [["Y1"]],
      prerequisites: [["P1", "P2"]],
    });
  });

  it("keeps unknown (null) apart from none ([])", () => {
    const { offering: out } = publishCatalog(
      offering("X1", "X2"),
      file(component("X1", { equivalents: null }), component("X2")),
    );
    expect(out.courses[0].equivalents).toBeNull();
    expect(out.courses[1].equivalents).toEqual([]);
  });

  it("says unknown for an offered course the catalogue does not have", () => {
    const { offering: out } = publishCatalog(offering("NEW1"), file());
    expect(out.courses[0]).toMatchObject({
      equivalents: null,
      prerequisites: null,
    });
    expect(out.courses[0]).not.toHaveProperty("unit");
  });

  it("lists only the cited courses that are not offered, even with no section", () => {
    const { catalog } = publishCatalog(
      offering("X1", "Y1"),
      file(
        component("X1", {
          equivalents: [["Y1"], ["Y2", "Y3"]],
          prerequisites: [["P1"]],
        }),
        component("Y1"),
        component("Y2"),
        component("Y3"),
        component("P1"),
        component("UNRELATED"),
      ),
    );
    expect(Object.keys(catalog.courses).sort()).toEqual(["P1", "Y2", "Y3"]);
    expect(catalog.courses.Y2).toEqual({
      name: "NAME Y2",
      unit: "UNIT Y2",
      prerequisites: [],
    });
  });

  it("leaves out a cited code the catalogue does not know", () => {
    const { catalog } = publishCatalog(
      offering("X1"),
      file(component("X1", { equivalents: [["GONE9"]] })),
    );
    expect(catalog.courses).toEqual({});
  });

  it("carries the source, with its date and licence", () => {
    const { catalog } = publishCatalog(offering("X1"), file(component("X1")));
    expect(catalog.source).toEqual(source);
  });

  it("never reverses or chains: only what the catalogue says of an offered course", () => {
    const { offering: out } = publishCatalog(
      offering("X1", "Y1"),
      file(
        component("X1", { equivalents: [["Y1"]] }),
        component("Y1"),
        component("Z1", { equivalents: [["X1"]] }),
      ),
    );
    expect(out.courses[1].equivalents).toEqual([]);
  });

  it("also publishes the equivalences of courses nobody offers this term", () => {
    const { catalog } = publishCatalog(
      offering("X1"),
      file(
        component("X1"),
        component("PEND1", { equivalents: [["Y9"]] }),
        component("Y9", { prerequisites: [["P9"]] }),
        component("P9"),
        component("QUIET1"),
      ),
    );
    expect(catalog.courses.PEND1).toMatchObject({
      name: "NAME PEND1",
      equivalents: [["Y9"]],
    });
    expect(catalog.courses.Y9).toMatchObject({ prerequisites: [["P9"]] });
    expect(catalog.courses).not.toHaveProperty("QUIET1");
  });

  it("refuses a file that is not a catalogue", () => {
    expect(() => publishCatalog(offering("X1"), { components: [] })).toThrow(
      /catalog/i,
    );
    expect(() =>
      publishCatalog(offering("X1"), file(component("X1"), component("X1"))),
    ).toThrow(/X1/);
  });

  it("overrides equivalents of offered and non-offered courses from the verified layer", () => {
    const { offering: out, catalog } = publishCatalog(
      offering("FGA0085"),
      file(
        component("FGA0085", { equivalents: [], prerequisites: [["MAT0025"]] }),
        component("FGA0146", {
          equivalents: null,
          prerequisites: [["FGA0003"]],
        }),
        component("CIC0002"),
        component("FGA0145"),
        component("FGA0147"),
        component("MAT0025"),
        component("FGA0003"),
      ),
      verifiedFile(
        verifiedComponent("FGA0085", { equivalents: [["CIC0002"]] }),
        verifiedComponent("FGA0146", {
          equivalents: [["FGA0145"], ["FGA0147"]],
        }),
      ),
    );
    expect(out.courses[0]).toMatchObject({
      code: "FGA0085",
      equivalents: [["CIC0002"]],
      prerequisites: [["MAT0025"]],
    });
    expect(catalog.courses.FGA0146).toMatchObject({
      equivalents: [["FGA0145"], ["FGA0147"]],
      prerequisites: [["FGA0003"]],
    });
    expect(catalog.courses.CIC0002).toMatchObject({
      name: "NAME CIC0002",
      unit: "UNIT CIC0002",
    });
    expect(catalog.courses.CIC0002).not.toHaveProperty("equivalents");
    expect(catalog.courses.FGA0145).toBeDefined();
    expect(catalog.courses.FGA0147).toBeDefined();
  });

  it("adds a verified course absent from the open catalog with null prerequisites", () => {
    const { offering: out, catalog } = publishCatalog(
      offering("FGA0312"),
      file(),
      verifiedFile(
        verifiedComponent("FGA0312", {
          name: "MÉTODOS DE DESENVOLVIMENTO DE SOFTWARE",
          equivalents: [],
        }),
        verifiedComponent("FGA0318", {
          name: "ENGENHARIA DE PRODUTO DE SOFTWARE",
          equivalents: [],
        }),
      ),
    );
    expect(out.courses[0]).toMatchObject({
      code: "FGA0312",
      unit: "FACULDADE DO GAMA",
      equivalents: [],
      prerequisites: null,
    });
    expect(catalog.courses.FGA0318).toEqual({
      name: "ENGENHARIA DE PRODUTO DE SOFTWARE",
      unit: "FACULDADE DO GAMA",
      equivalents: [],
      prerequisites: null,

      equivalencesCheckedAt: "2026-12-21",
    });
  });

  it("brings the prerequisites read on SIGAA, and none when they were not read", () => {
    const read = (more: Record<string, unknown>) =>
      publishCatalog(
        offering("FGA0312"),
        file(),
        verifiedFile(verifiedComponent("FGA0312", more)),
      ).offering.courses[0].prerequisites;
    expect(read({ prerequisites: [["FGA0158"]] })).toEqual([["FGA0158"]]);
    expect(read({ prerequisites: [] })).toEqual([]);
    expect(read({})).toBeNull();
    expect(() => read({ prerequisites: "FGA0158" })).toThrow();
  });

  it("propagates catalog.source.verified with the latest checkedAt date and count", () => {
    const { catalog } = publishCatalog(
      offering("FGA0085"),
      file(component("FGA0085"), component("CIC0002")),
      verifiedFile(
        verifiedComponent("FGA0085", {
          equivalents: [["CIC0002"]],
          checkedAt: "2026-12-19",
        }),
        verifiedComponent("FGA0312", {
          equivalents: [],
          checkedAt: "2026-12-21",
        }),
      ),
    );
    expect(catalog.source).toEqual({
      ...source,
      verified: {
        ...verifiedSource,
        checkedAt: "2026-12-21",
        count: 2,
      },
    });
  });

  it("refuses an invalid verified file or duplicate verified codes", () => {
    const base = file(component("FGA0085"));
    for (const invalid of [
      null,
      { ...verifiedFile(verifiedComponent("FGA0085")), schemaVersion: 2 },
      { ...verifiedFile(verifiedComponent("FGA0085")), university: "usp" },
      verifiedFile(),
      {
        ...verifiedFile(verifiedComponent("FGA0085")),
        source: { ...verifiedSource, url: "http://sigaa.unb.br/x" },
      },
      {
        ...verifiedFile(verifiedComponent("FGA0085")),
        source: { ...verifiedSource, url: "javascript:alert(1)" },
      },
      verifiedFile(verifiedComponent("invalid-code")),
      verifiedFile(
        verifiedComponent("FGA0085", { equivalents: [["not-a-code"]] }),
      ),
    ]) {
      expect(() => publishCatalog(offering("FGA0085"), base, invalid)).toThrow(
        /verified/i,
      );
    }
    expect(() =>
      publishCatalog(
        offering("FGA0085"),
        base,
        verifiedFile(
          verifiedComponent("FGA0085"),
          verifiedComponent("FGA0085"),
        ),
      ),
    ).toThrow(/FGA0085/);
  });

  it("allows an empty unit string in a verified component", () => {
    const { offering: out } = publishCatalog(
      offering("FGA0312"),
      file(),
      verifiedFile(verifiedComponent("FGA0312", { unit: "", equivalents: [] })),
    );
    expect(out.courses[0]).toMatchObject({
      code: "FGA0312",
      unit: "",
      equivalents: [],
      prerequisites: null,
    });
  });

  it("dates the equivalences of each course checked on SIGAA, and of no other", () => {
    const { offering: out, catalog } = publishCatalog(
      offering("FGA0085", "X1"),
      file(
        component("X1", { equivalents: [["CIC0002"]] }),
        component("CIC0002", { equivalents: [["X1"]] }),
      ),
      verifiedFile(
        verifiedComponent("FGA0085", { checkedAt: "2026-12-22" }),
        verifiedComponent("FGA0312", { equivalents: [["CIC0002"]] }),
      ),
    );
    expect(out.courses[0]).toMatchObject({
      equivalencesCheckedAt: "2026-12-22",
    });
    expect(out.courses[1]).not.toHaveProperty("equivalencesCheckedAt");
    expect(catalog.courses.FGA0312).toMatchObject({
      equivalencesCheckedAt: "2026-12-21",
    });
    // Cited, not offered and not checked: it is in the file, with no date.
    expect(catalog.courses.CIC0002).toBeDefined();
    expect(catalog.courses.CIC0002).not.toHaveProperty("equivalencesCheckedAt");
  });

  it("stays identical when verifiedFile is undefined", () => {
    const base = file(
      component("X1", { equivalents: [["Y1"]] }),
      component("Y1"),
    );
    const withoutVerified = publishCatalog(offering("X1"), base);
    expect(publishCatalog(offering("X1"), base, undefined)).toEqual(
      withoutVerified,
    );
  });
});

describe("the equivalences checked on SIGAA, from the data to the site", () => {
  const ALL_THREE = ["FAR0004", "FAR0172", "FAR0177"];

  // The two courses the site wrote by hand for a few days (ADR 0036).
  it.each([
    ["FCE0256", "FAR0177", "FCE0932"],
    ["FCE0370", "FAR0004", "FCE0936"],
  ])(
    "%s takes what the data checked, and no longer %s alone, offered or only cited",
    (code, old, own) => {
      const open = file(component(code, { equivalents: [[old]] }));
      const checked = verifiedFile(
        verifiedComponent(code, {
          equivalents: [ALL_THREE, [own]],
          checkedAt: "2026-12-29",
        }),
      );
      for (const codes of [[code], []]) {
        const published = publishCatalog(offering(...codes), open, checked);
        expect(readCatalog(published).courses.get(code)).toMatchObject({
          equivalents: [ALL_THREE, [own]],
          equivalencesCheckedAt: "2026-12-29",
        });
      }
    },
  );
});
