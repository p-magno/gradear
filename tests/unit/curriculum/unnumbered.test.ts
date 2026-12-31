import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import {
  type Curriculum,
  degreesOf,
  findCurriculum,
  readCurricula,
  refusedIn,
} from "../../../src/curriculum/read";
import {
  identityOf,
  isUnnumberedCode,
  withoutReplacedVersions,
} from "../../../src/curriculum/unnumbered";

// Invented courses, in the format gradear-dados writes. "nf-" is a copy that never had the number
// of SIGAA; a negative version is one from before SIGAA (ADR 0066).
const course = {
  code: "TST0001",
  name: "DISCIPLINA INVENTADA",
  hours: 60,
  suggestedTerm: 1,
  mandatory: true,
};
const file = (degree: string, code: string, extra: object = {}) => ({
  degree,
  code,
  effectiveFrom: /\d{4}\.\d$/.exec(code)?.[0],
  confidence: "unconfirmed",
  courses: [course],
  ...extra,
});
const read = (...curricula: unknown[]) => readCurricula({ curricula });
const codes = (curricula: readonly Curriculum[]) =>
  curricula.map(({ code }) => code);

describe("a copy without the number of SIGAA", () => {
  it("is read, named by its term and type, and the code of the data is gone", () => {
    const [direito] = read(file("DIREITO", "nf-direito-bacharelado-2019.2"));
    expect(direito).toMatchObject({
      degree: "Direito",
      code: "direito-bacharelado-2019.2",
      inForceFrom: 2019,
      unnumbered: { term: "2019.2", type: "bachelor", old: false },
    });
    expect(JSON.stringify(direito)).not.toContain("nf-");
  });

  it.each([
    ["bacharelado", "bachelor"],
    // One copy misspells it, and it is still a bachelor's degree.
    ["bacharelo", "bachelor"],
    ["licenciatura", "teaching"],
    ["cirurgiao-dentista", null],
  ])("ending in %s has the type %s", (ending, type) => {
    const [one] = read(
      file("CURSO INVENTADO", `nf-inventado-${ending}-2020.1`),
    );
    expect(one.unnumbered?.type).toBe(type);
  });

  it("takes the type from the end only, not from the name of the degree", () => {
    const [one] = read(file("X", "nf-licenciatura-do-campo-2020.1"));
    expect(one.unnumbered?.type).toBeNull();
  });

  it.each(["official", "hours-match", undefined, "other"])(
    "is never taken as confirmed, even when the file says %j",
    (confidence) => {
      const [one] = read(
        file("DIREITO", "nf-direito-bacharelado-2019.2", { confidence }),
      );
      expect(one.confidence).toBe("unconfirmed");
    },
  );

  it.each([
    "nf-",
    "nf-2019.2",
    "nf-direito-bacharelado",
    "nf-direito-bacharelado-2019",
    "nf-direito-bacharelado-2019.2-x",
    "nf-<b>-2019.2",
    "nf-Direito-2019.2",
    "x-nf-direito-2019.2",
    `nf-${"a".repeat(121)}-2019.2`,
  ])(
    "is refused, and told by the name of the degree, with the code %j",
    (code) => {
      const data = { curricula: [file("DIREITO", code)] };
      expect(readCurricula(data)).toEqual([]);
      expect(refusedIn(data)).toEqual(["Direito"]);
    },
  );
});

describe("the 13 degrees that were missing", () => {
  it.each([
    ["CIÊNCIA DA COMPUTAÇÃO", "ciencia-da-computacao-bacharelado"],
    ["CIÊNCIAS CONTÁBEIS", "ciencias-contabeis-bacharelado"],
    ["CIÊNCIAS NATURAIS", "ciencias-naturais-licenciatura"],
    [
      "COMUNICAÇÃO SOCIAL - JORNALISMO",
      "comunicacao-social-jornalismo-bacharelado",
    ],
    ["DIREITO", "direito-bacharelado"],
    [
      "EDUCAÇÃO FÍSICA - CICLO BÁSICO",
      "educacao-fisica-ciclo-basico-bacharelado",
    ],
    [
      "ENGENHARIA DE REDES DE COMUNICAÇÃO",
      "engenharia-de-redes-de-comunicacao-bacharelado",
    ],
    ["ESTATÍSTICA", "estatistica-bacharelado"],
    ["HISTÓRIA", "historia-licenciatura"],
    [
      "LETRAS - LÍNGUA INGLESA E RESPECTIVA LITERATURA",
      "letras-lingua-inglesa-e-respectiva-literatura-licenciatura",
    ],
    ["MÚSICA - TROMPA", "musica-trompa-bacharelado"],
    ["PEDAGOGIA", "pedagogia-licenciatura"],
    ["PSICOLOGIA", "psicologia-bacharelado"],
  ])("lists %s", (degree, slug) => {
    const data = { curricula: [file(degree, `nf-${slug}-2020.1`)] };
    const [only, ...others] = degreesOf(readCurricula(data));
    expect(others).toEqual([]);
    expect(only.name.toUpperCase()).toBe(degree);
    expect(only.versions).toMatchObject([
      { code: `${slug}-2020.1`, confidence: "unconfirmed" },
    ]);
    expect(refusedIn(data)).toEqual([]);
  });
});

describe("an old version, with a negative number", () => {
  const old = (code: string, term: unknown, extra: object = {}) =>
    file("CURSO ANTIGO", code, {
      effectiveFrom: term,
      confidence: "hours-match",
      ...extra,
    });

  it("is read when the degree has nothing else, without the negative number", () => {
    const [one] = read(old("1111/-2", "2017.1"));
    expect(one).toMatchObject({
      code: "1111-antiga-2-2017.1",
      confidence: "hours-match",
      unnumbered: { term: "2017.1", type: null, old: true },
    });
  });

  it.each([undefined, null, "2017", 2017, "01/03/2017"])(
    "is refused without the term that names it: %j",
    (term) => {
      const data = { curricula: [old("1111/-2", term)] };
      expect(readCurricula(data)).toEqual([]);
      expect(refusedIn(data)).toEqual(["Curso Antigo"]);
    },
  );
});

/** The other rule of ADR 0066: an old version only in a degree with nothing else at all. */
function onlyWithNothingElse(curricula: readonly Curriculum[]) {
  const others = new Set(
    curricula.filter((c) => !c.unnumbered?.old).map(({ degree }) => degree),
  );
  return curricula.filter((c) => !c.unnumbered?.old || !others.has(c.degree));
}

describe("withoutReplacedVersions", () => {
  const one = (degree: string, code: string, old?: boolean) =>
    ({
      degree,
      code,
      ...(old !== undefined && {
        unnumbered: { term: "2017.1", type: null, old },
      }),
    }) as Curriculum;
  const all = [
    one("Com número", "1111/1"),
    one("Com número", "1111-antiga-2-2017.1", true),
    one("Só cópia", "so-copia-2017.1", false),
    one("Só cópia", "2222-antiga-2-2017.1", true),
    one("Só antiga", "3333-antiga-2-2017.1", true),
    one("Número e cópia", "4444/1"),
    one("Número e cópia", "numero-e-copia-2017.1", false),
    one("Número e cópia", "4444-antiga-1-2017.1", true),
  ];

  it("takes an old version out only of the degree that has one with a number", () => {
    expect(codes(withoutReplacedVersions(all))).toEqual([
      "1111/1",
      "so-copia-2017.1",
      "2222-antiga-2-2017.1",
      "3333-antiga-2-2017.1",
      "4444/1",
      "numero-e-copia-2017.1",
    ]);
  });

  it("differs from the stricter rule only in a degree with copies and no number", () => {
    const strict = codes(onlyWithNothingElse(all));
    expect(
      withoutReplacedVersions(all).filter(({ code }) => !strict.includes(code)),
    ).toMatchObject([{ degree: "Só cópia", code: "2222-antiga-2-2017.1" }]);
  });

  it("is what the reader applies, and what it leaves out is not a refusal", () => {
    const data = {
      curricula: [
        file("COM NÚMERO", "1111/1"),
        file("COM NÚMERO", "1111/-2", { effectiveFrom: "2017.1" }),
        // It would be left out anyway: there is nothing to tell the student.
        file("COM NÚMERO", "1111/-1", { courses: [] }),
      ],
    };
    expect(codes(readCurricula(data))).toEqual(["1111/1"]);
    expect(refusedIn(data)).toEqual([]);
  });

  it("keeps the old version when the one with a number could not be read", () => {
    const data = {
      curricula: [
        file("COM NÚMERO", "1111/1", { courses: [] }),
        file("COM NÚMERO", "1111/-2", { effectiveFrom: "2017.1" }),
      ],
    };
    expect(codes(readCurricula(data))).toEqual(["1111-antiga-2-2017.1"]);
    expect(refusedIn(data)).toEqual(["1111/1"]);
  });
});

describe("the order of the versions without a number", () => {
  const ordered = (...list: unknown[]) => [
    codes(degreesOf(read(...list))[0].versions),
    codes(degreesOf(read(...[...list].reverse()))[0].versions),
  ];

  it("never come before one with a number, however recent", () => {
    const inOrder = ["1111/2", "1111/1", "curso-bacharelado-2026.1"];
    expect(
      ordered(
        file("CURSO", "1111/1", { effectiveFrom: "2010.1" }),
        file("CURSO", "nf-curso-bacharelado-2026.1"),
        file("CURSO", "1111/2", { effectiveFrom: "2012.1" }),
      ),
    ).toEqual([inOrder, inOrder]);
  });

  it("go by the whole term, not only by the year", () => {
    const inOrder = [
      "curso-licenciatura-2017.1",
      "curso-licenciatura-2016.2",
      "curso-bacharelado-2016.1",
      "curso-licenciatura-2016.1",
    ];
    expect(
      ordered(
        file("CURSO", "nf-curso-licenciatura-2016.1"),
        file("CURSO", "nf-curso-licenciatura-2016.2"),
        file("CURSO", "nf-curso-licenciatura-2017.1"),
        file("CURSO", "nf-curso-bacharelado-2016.1"),
      ),
    ).toEqual([inOrder, inOrder]);
  });

  it("put what the hours confirm before a newer one nobody confirmed", () => {
    const inOrder = ["1111-antiga-2-2017.1", "curso-licenciatura-2020.1"];
    expect(
      ordered(
        file("CURSO", "nf-curso-licenciatura-2020.1"),
        file("CURSO", "1111/-2", {
          effectiveFrom: "2017.1",
          confidence: "hours-match",
        }),
      ),
    ).toEqual([inOrder, inOrder]);
  });
});

describe("what is reported as refused, without a number", () => {
  it("names the degree and the term, never the code of the data", () => {
    const refused = refusedIn({
      curricula: [
        file("DIREITO", "nf-direito-bacharelado-2019.2", { courses: [] }),
        file("CURSO ANTIGO", "1111/-2", {
          effectiveFrom: "2017.1",
          courses: "x",
        }),
        { ...file("", "nf-direito-bacharelado-2019.2"), degree: undefined },
        file("ENGENHARIA DE SOFTWARE", "sem-codigo"),
      ],
    });
    expect(refused).toEqual([
      "Direito 2019.2",
      "Curso Antigo 2017.1",
      "sem nome 2019.2",
      "Engenharia de Software",
    ]);
  });
});

describe("the code that stands for a version without a number", () => {
  const term = fc
    .tuple(fc.integer({ min: 1990, max: 2099 }), fc.constantFrom(0, 1, 2, 4))
    .map(([year, part]) => `${year}.${part}`);
  const slug = fc.stringMatching(/^[a-z][a-z0-9-]{0,30}$/);
  const inTheData = fc.oneof(
    fc.record({
      code: fc.tuple(slug, term).map(([words, when]) => `nf-${words}-${when}`),
      from: fc.constant(undefined),
    }),
    fc.record({
      code: fc
        .tuple(
          fc.integer({ min: 100, max: 9999 }),
          fc.integer({ min: 1, max: 9 }),
        )
        .map(([degree, version]) => `${degree}/-${version}`),
      from: term,
    }),
    fc.record({
      code: fc
        .tuple(
          fc.integer({ min: 100, max: 9999 }),
          fc.integer({ min: 0, max: 9 }),
        )
        .map(([degree, version]) => `${degree}/${version}`),
      from: fc.constant(undefined),
    }),
  );

  it("is never the same for two different curricula", () => {
    fc.assert(
      fc.property(inTheData, inTheData, (a, b) => {
        fc.pre(a.code !== b.code || a.from !== b.from);
        const [codeA, codeB] = [a, b].map(
          ({ code, from }) => identityOf(code, from)?.code,
        );
        expect(codeA).toBeDefined();
        expect(codeA).not.toBe(codeB);
      }),
    );
  });

  it("is one the address accepts, and only when there is no number", () => {
    fc.assert(
      fc.property(inTheData, ({ code, from }) => {
        const identity = identityOf(code, from);
        expect(isUnnumberedCode(identity?.code ?? "")).toBe(
          identity?.unnumbered !== undefined,
        );
      }),
    );
  });

  it("finds its curriculum only when it is exactly the same", () => {
    const curricula = read(file("DIREITO", "nf-direito-bacharelado-2019.2"));
    const found = (code: string) => findCurriculum(curricula, code)?.degree;
    expect(found("direito-bacharelado-2019.2")).toBe("Direito");
    expect(found("direito-bacharelado-2019.1")).toBeUndefined();
    expect(found("direito")).toBeUndefined();
    expect(found("nf-direito-bacharelado-2019.2")).toBeUndefined();
  });
});
