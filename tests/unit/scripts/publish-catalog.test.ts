import { describe, expect, it } from "vitest";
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
});
