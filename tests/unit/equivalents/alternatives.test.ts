import { describe, expect, it } from "vitest";
import {
  alternativesFor,
  missingOf,
  offeredAlternatives,
  passedWithEquivalents,
} from "../../../src/equivalents/alternatives";
import { worldOf } from "./world";

/** FGA0073 and FGA0071 both accept CIC0094; EST0023 does not accept FGA0157 back. */
const world = worldOf(
  { code: "FGA0073", equivalents: [["CIC0094"]], sections: ["gama"] },
  { code: "FGA0071", equivalents: [["CIC0094"]], sections: ["gama"] },
  {
    code: "CIC0094",
    sections: ["darcy-ribeiro", "darcy-ribeiro", "gama"],
    credits: 6,
  },
  { code: "FGA0157", equivalents: [["EST0023"]], sections: ["gama"] },
  {
    code: "EST0023",
    sections: ["darcy-ribeiro"],
    prerequisites: [["MAT0025"]],
  },
  { code: "FGA0146", equivalents: [["CIC0004"]], sections: ["gama"] },
  { code: "CIC0004" },
  {
    code: "FGA0108",
    equivalents: [["MAT0070", "MAT0071"]],
    sections: ["gama"],
  },
  { code: "MAT0070", sections: ["darcy-ribeiro"] },
  { code: "MAT0071", sections: ["darcy-ribeiro"] },
  { code: "FGA0313", equivalents: null, sections: ["gama"] },
  {
    code: "FGA0137",
    equivalents: [["FGA0135"], ["FGA0136"]],
    sections: ["gama"],
  },
  { code: "FGA0135", sections: ["gama"] },
  { code: "FGA0136", sections: ["gama"] },
  { code: "MAT0025" },
  { code: "NEW0001", equivalents: [["UNK0001"]], sections: ["gama"] },
  { code: "UNK0001", sections: ["unknown"] },
  { code: "FGA0900", equivalents: [["QQ0001"]], sections: ["gama"] },
  { code: "QQ0001", sections: ["gama"], prerequisites: null },
  { code: "CHAIN1", equivalents: [["FGA0073"]] },
);
const ask = (
  code: string,
  wanted: string[] = [code],
  completed: ReadonlySet<string> | null = null,
) => alternativesFor(code, { ...world, wanted, completed });

describe("alternativesFor", () => {
  it("names the courses and counts the sections on each campus", () => {
    const [alternative] = ask("FGA0073").alternatives;
    expect(alternative.key).toBe("CIC0094");
    expect(alternative.courses).toEqual([
      expect.objectContaining({
        code: "CIC0094",
        name: "Name CIC0094",
        unit: "Unit CIC0094",
        sections: 3,
        campuses: [
          { campus: "gama", sections: 1 },
          { campus: "darcy-ribeiro", sections: 2 },
        ],
      }),
    ]);
    expect(alternative.state).toBe("can-accept");
    expect(alternative.canAccept).toBe(true);
  });

  it("says what each alternative counts for, among the wanted courses", () => {
    const both = ask("FGA0073", ["FGA0073", "FGA0071"]).alternatives[0];
    expect(both.countsFor).toEqual(["FGA0073", "FGA0071"]);
    const one = ask("FGA0073", ["FGA0073", "FGA0157"]).alternatives[0];
    expect(one.countsFor).toEqual(["FGA0073"]);
  });

  it("never reverses an equivalence", () => {
    expect(ask("EST0023").alternatives).toEqual([]);
    expect(ask("CIC0094").alternatives).toEqual([]);
    expect(ask("EST0023").known).toBe(true);
  });

  it("tells a course without equivalents from an unknown one", () => {
    expect(ask("FGA0313")).toEqual({ known: false, alternatives: [] });
    expect(ask("NOWHERE1")).toEqual({ known: false, alternatives: [] });
  });

  it("says when nobody offers it this term", () => {
    const [alternative] = ask("FGA0146").alternatives;
    expect(alternative.state).toBe("no-sections");
    expect(alternative.canAccept).toBe(false);
    expect(alternative.courses[0]).toMatchObject({
      code: "CIC0004",
      sections: 0,
      campuses: [],
    });
  });

  it("shows two courses together, and does not let them be accepted", () => {
    const [alternative] = ask("FGA0108").alternatives;
    expect(alternative.key).toBe("MAT0070+MAT0071");
    expect(alternative.courses.map(({ code }) => code)).toEqual([
      "MAT0070",
      "MAT0071",
    ]);
    expect(alternative.state).toBe("together");
    expect(alternative.canAccept).toBe(false);
  });

  it("keeps separate alternatives separate", () => {
    expect(ask("FGA0137").alternatives.map(({ key }) => key)).toEqual([
      "FGA0135",
      "FGA0136",
    ]);
  });

  it("gives the prerequisites when there is no transcript", () => {
    const [alternative] = alternativesFor("FGA0157", {
      ...world,
      wanted: ["FGA0157"],
      completed: null,
    }).alternatives;
    expect(alternative.state).toBe("can-accept");
    expect(alternative.courses[0]).toMatchObject({
      prerequisites: [["MAT0025"]],
      missing: null,
    });
  });

  it("says what is missing when the transcript does not meet them", () => {
    const [alternative] = ask(
      "FGA0157",
      ["FGA0157"],
      new Set(["FGA0146"]),
    ).alternatives;
    expect(alternative.state).toBe("missing-prerequisites");
    expect(alternative.canAccept).toBe(false);
    expect(alternative.courses[0].missing).toEqual(["MAT0025"]);
  });

  it("accepts when the transcript meets them", () => {
    const [alternative] = ask(
      "FGA0157",
      ["FGA0157"],
      new Set(["MAT0025"]),
    ).alternatives;
    expect(alternative.state).toBe("can-accept");
    expect(alternative.courses[0].missing).toEqual([]);
  });

  it("does not say the campus when it was not published, but still lets it be accepted", () => {
    const [alternative] = ask("NEW0001").alternatives;
    expect(alternative.state).toBe("unknown-campus");
    expect(alternative.canAccept).toBe(true);
    expect(alternative.courses[0].campuses).toEqual([
      { campus: "unknown", sections: 1 },
    ]);
  });

  it("marks an alternative already passed", () => {
    const passed = new Set(["CIC0094"]);
    expect(ask("FGA0073", ["FGA0073"], passed).alternatives[0].passed).toBe(
      true,
    );
    expect(ask("FGA0073").alternatives[0].passed).toBe(false);
  });
});

describe("unknown prerequisites", () => {
  it("are shown as unknown, with a transcript or without", () => {
    for (const completed of [null, new Set(["MAT0025"])]) {
      const [alternative] = ask("FGA0900", ["FGA0900"], completed).alternatives;
      expect(alternative.state).toBe("unknown-prerequisites");
      expect(alternative.canAccept).toBe(false);
      expect(alternative.needsConfirmation).toBe(true);
      expect(alternative.courses[0].missing).toBeNull();
    }
  });
  it("do not touch the ones that can be accepted", () => {
    expect(ask("FGA0073").alternatives[0].needsConfirmation).toBe(false);
  });
});

describe("passedWithEquivalents", () => {
  it("counts X as passed when an alternative of X was passed", () => {
    const passed = passedWithEquivalents(new Set(["CIC0094"]), world.catalog);
    expect([...passed].sort()).toEqual(["CIC0094", "FGA0071", "FGA0073"]);
  });

  it("needs every course of a pair", () => {
    expect(
      passedWithEquivalents(new Set(["MAT0070"]), world.catalog).has("FGA0108"),
    ).toBe(false);
    expect(
      passedWithEquivalents(new Set(["MAT0070", "MAT0071"]), world.catalog).has(
        "FGA0108",
      ),
    ).toBe(true);
  });

  it("never takes a second step: only what was passed directly counts", () => {
    const directly = new Set(["CIC0094"]);
    const viaHistory = new Set(["CIC0094", "FGA0073"]);
    expect(passedWithEquivalents(directly, world.catalog).has("CHAIN1")).toBe(
      false,
    );
    const [alternative] = alternativesFor("CHAIN1", {
      ...world,
      wanted: ["CHAIN1"],
      completed: viaHistory,
      direct: directly,
    }).alternatives;
    expect(alternative.passed).toBe(false);
    expect(alternative.state).toBe("counted-not-taken");
  });

  it("neither reverses nor chains", () => {
    const passed = passedWithEquivalents(new Set(["FGA0073"]), world.catalog);
    expect(passed.has("CIC0094")).toBe(false);
    const chain = worldOf(
      { code: "A", equivalents: [["B"]] },
      { code: "B", equivalents: [["C"]] },
      { code: "C" },
    );
    expect(
      [...passedWithEquivalents(new Set(["C"]), chain.catalog)].sort(),
    ).toEqual(["B", "C"]);
  });
});

describe("a course counted as fulfilled but not taken (one step, ADR 0031)", () => {
  const found = (completed: string[], direct: string[]) =>
    alternativesFor("FGA0073", {
      ...world,
      wanted: ["FGA0073"],
      completed: new Set(completed),
      direct: new Set(direct),
    }).alternatives[0];

  it("is not called passed and cannot be accepted", () => {
    const alternative = found(["CIC0094"], []);
    expect(alternative.state).toBe("counted-not-taken");
    expect(alternative.passed).toBe(false);
    expect(alternative.canAccept).toBe(false);
    expect(alternative.needsConfirmation).toBe(false);
  });

  it("is passed when it was taken", () => {
    expect(found(["CIC0094"], ["CIC0094"]).passed).toBe(true);
  });
});

describe("an equivalent the catalogue does not describe", () => {
  const ghost = worldOf({ code: "ASKED", equivalents: [["GHOST"]] });

  it("is shown by its code, with everything else unknown", () => {
    const [alternative] = alternativesFor("ASKED", {
      ...ghost,
      wanted: ["ASKED", "NOWHERE1"],
    }).alternatives;
    expect(alternative.countsFor).toEqual(["ASKED"]);
    expect(alternative.courses[0]).toMatchObject({
      name: "GHOST",
      unit: null,
      prerequisites: null,
    });
  });
});

describe("a pair of courses", () => {
  const pair = worldOf(
    { code: "ASKED", equivalents: [["B2", "A1"]] },
    { code: "A1", sections: ["gama"] },
    { code: "B2" },
  );
  const asked = (completed: string[], direct = completed) =>
    alternativesFor("ASKED", {
      ...pair,
      wanted: ["ASKED"],
      completed: new Set(completed),
      direct: new Set(direct),
    }).alternatives[0];

  it("has the same key and order however the catalogue lists it", () => {
    expect(asked([]).key).toBe("A1+B2");
    expect(asked([]).courses.map(({ code }) => code)).toEqual(["A1", "B2"]);
  });
  it("has no sections when one of the two has none", () => {
    expect(asked([]).state).toBe("no-sections");
  });
  it("is neither passed nor counted with only one of the two", () => {
    expect(asked(["A1"])).toMatchObject({
      passed: false,
      state: "no-sections",
    });
  });
});

it("says the campus is unknown when only some sections lack it", () => {
  const mixed = worldOf(
    { code: "ASKED", equivalents: [["MIXED"]] },
    { code: "MIXED", sections: ["gama", "unknown"] },
  );
  const [alternative] = alternativesFor("ASKED", {
    ...mixed,
    wanted: ["ASKED"],
  }).alternatives;
  expect(alternative.state).toBe("unknown-campus");
});

describe("offeredAlternatives", () => {
  const seen = (
    code: string,
    accepted: string[],
    completed: ReadonlySet<string> | null = null,
  ) =>
    offeredAlternatives(
      code,
      { ...world, wanted: [code], completed },
      accepted,
    );

  it("counts only the sections at the accepted campuses", () => {
    const [{ courses }] = seen("FGA0073", ["darcy-ribeiro"]);
    expect(courses[0]).toMatchObject({
      sections: 2,
      campuses: [{ campus: "darcy-ribeiro", sections: 2 }],
    });
  });
  it("keeps the sections that do not say the campus", () => {
    const [{ courses }] = seen("NEW0001", ["gama"]);
    expect(courses[0]).toMatchObject({
      sections: 1,
      campuses: [{ campus: "unknown", sections: 1 }],
    });
  });
  it("tells every campus of the one given only somewhere else", () => {
    const [{ courses }] = seen("FGA0073", ["ceilandia"]);
    expect(courses[0]).toMatchObject({
      sections: 3,
      campuses: [
        { campus: "gama", sections: 1 },
        { campus: "darcy-ribeiro", sections: 2 },
      ],
    });
  });
  it("leaves out what nobody offers, and a pair with only one of the two", () => {
    expect(seen("FGA0146", ["gama"])).toEqual([]);
    const half = worldOf(
      { code: "ASKED", equivalents: [["A1", "A2"]] },
      { code: "A1", sections: ["gama"] },
      { code: "A2" },
    );
    expect(
      offeredAlternatives("ASKED", { ...half, wanted: ["ASKED"] }, ["gama"]),
    ).toEqual([]);
  });
  it("keeps what was already taken, offered or not", () => {
    const [taken] = seen("FGA0146", ["gama"], new Set(["CIC0004"]));
    expect(taken).toMatchObject({ key: "CIC0004", passed: true });
  });
  it("offers no other one when the course is fulfilled by one already taken", () => {
    const two = worldOf(
      { code: "ASKED", equivalents: [["A1"], ["A2"]] },
      { code: "A1", sections: ["gama"] },
      { code: "A2", sections: ["gama"] },
    );
    const keys = (completed: ReadonlySet<string>) =>
      offeredAlternatives("ASKED", { ...two, wanted: ["ASKED"], completed }, [
        "gama",
      ]).map(({ key }) => key);
    expect(keys(new Set())).toEqual(["A1", "A2"]);
    expect(keys(new Set(["A2"]))).toEqual(["A2"]);
  });
  it("gives nothing when the catalogue does not know the course", () => {
    expect(seen("FGA0313", ["gama"])).toEqual([]);
  });
});

describe("missingOf", () => {
  it("misses nothing when there are no prerequisites or they are unknown", () => {
    expect(missingOf([], new Set())).toEqual([]);
    expect(missingOf(null, new Set())).toEqual([]);
  });
});
