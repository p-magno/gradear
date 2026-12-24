import { describe, expect, it } from "vitest";
import type { Candidate } from "../../../src/engine/generate";
import { candidatesWith } from "../../../src/equivalents/candidates";
import { section, worldOf } from "./world";

const world = worldOf(
  { code: "X1", equivalents: [["Y1"]], sections: ["gama"] },
  { code: "X2", equivalents: [["Y1"], ["Y2"]], sections: ["gama"] },
  { code: "X3", equivalents: [["Y3"]], sections: ["gama"] },
  { code: "Y1", sections: ["darcy-ribeiro", "darcy-ribeiro"], credits: 6 },
  { code: "Y2", sections: ["darcy-ribeiro"], credits: 2 },
  { code: "Y3", sections: ["darcy-ribeiro"], prerequisites: [["P1"]] },
  { code: "P1" },
  { code: "Z1", equivalents: [["Z2", "Z3"]], sections: ["gama"] },
  { code: "Z2", sections: ["darcy-ribeiro"] },
  { code: "Z3", sections: ["darcy-ribeiro"] },
  { code: "X4", equivalents: [["NONE1"]], sections: ["gama"] },
  { code: "NONE1" },
);
const base = (...codes: string[]): Candidate[] =>
  codes.map((code) => ({
    code,
    credits: 4,
    sections: [section(code, "1")],
  }));
const build = (
  accepted: string[],
  wanted: string[],
  extra: {
    required?: string[];
    pinned?: Record<string, string>;
    completed?: ReadonlySet<string> | null;
    base?: Candidate[];
  } = {},
) =>
  candidatesWith(extra.base ?? base(...wanted), accepted, {
    ...world,
    wanted,
    required: extra.required ?? wanted,
    pinned: extra.pinned ?? {},
    completed: extra.completed ?? null,
  });

describe("candidatesWith", () => {
  it("adds nothing when nothing was accepted", () => {
    const { candidates } = build([], ["X1", "X2"]);
    expect(candidates.map(({ code }) => code)).toEqual(["X1", "X2"]);
  });

  it("adds an accepted alternative with its own credits, sections and what it fulfils", () => {
    const { candidates } = build(["Y1"], ["X1", "X2"]);
    const y = candidates.find(({ code }) => code === "Y1");
    expect(y).toMatchObject({ credits: 6, fulfils: ["X1", "X2"] });
    expect(y?.sections.map(({ id }) => id)).toEqual(["Y1-1", "Y1-2"]);
    expect(candidates.map(({ code }) => code)).toEqual(["X1", "X2", "Y1"]);
  });

  it("fulfils only the courses that are wanted", () => {
    const { candidates } = build(["Y1"], ["X1"]);
    expect(candidates.at(-1)?.fulfils).toEqual(["X1"]);
  });

  it("leaves out what the student did not accept", () => {
    const { candidates } = build(["Y2"], ["X1", "X2"]);
    expect(candidates.map(({ code }) => code)).toEqual(["X1", "X2", "Y2"]);
  });

  it("never adds the same alternative twice", () => {
    const { candidates } = build(["Y1", "Y1"], ["X1", "X2"]);
    expect(candidates.filter(({ code }) => code === "Y1")).toHaveLength(1);
  });

  it("ignores an alternative that counts for nothing wanted", () => {
    const { candidates } = build(["Y3"], ["X1"]);
    expect(candidates.map(({ code }) => code)).toEqual(["X1"]);
  });

  it("ignores codes that are not alternatives of anything", () => {
    const { candidates } = build(["ZZZ9", "X1"], ["X1"]);
    expect(candidates.map(({ code }) => code)).toEqual(["X1"]);
  });

  it("a pinned section wins: no alternative to a pinned course enters", () => {
    const { candidates } = build(["Y1", "Y2"], ["X1", "X2"], {
      pinned: { X1: "X1-1" },
    });
    expect(candidates.map(({ code }) => code)).toEqual(["X1", "X2", "Y2"]);
    expect(candidates.at(-1)?.fulfils).toEqual(["X2"]);
  });

  it("ignores a pair, which can only be shown", () => {
    const { candidates } = build(["Z2.Z3", "Z2+Z3", "Z2"], ["Z1"]);
    expect(candidates.map(({ code }) => code)).toEqual(["Z1"]);
  });

  it("ignores an alternative nobody offers this term", () => {
    const { candidates } = build(["NONE1"], ["X4"]);
    expect(candidates.map(({ code }) => code)).toEqual(["X4"]);
  });

  it("ignores an alternative whose prerequisites the transcript does not meet", () => {
    const missing = build(["Y3"], ["X3"], { completed: new Set(["Q1"]) });
    expect(missing.candidates.map(({ code }) => code)).toEqual(["X3"]);
    const met = build(["Y3"], ["X3"], { completed: new Set(["P1"]) });
    expect(met.candidates.map(({ code }) => code)).toEqual(["X3", "Y3"]);
    const unread = build(["Y3"], ["X3"]);
    expect(unread.candidates.map(({ code }) => code)).toEqual(["X3", "Y3"]);
  });

  it("counts X as passed when its alternative was passed: X leaves, nothing is added", () => {
    const { candidates, required } = build(["Y1"], ["X1", "X2"], {
      completed: new Set(["Y1"]),
      required: ["X1", "X2"],
    });
    expect(candidates).toEqual([]);
    expect(required).toEqual([]);
  });

  it("keeps the other wanted courses when only one was passed through its alternative", () => {
    const { candidates, required } = build(["Y1"], ["X1", "X2"], {
      completed: new Set(["Y2"]),
      required: ["X1", "X2"],
    });
    expect(candidates.map(({ code }) => code)).toEqual(["X1", "Y1"]);
    expect(candidates.at(-1)?.fulfils).toEqual(["X1"]);
    expect(required).toEqual(["X1"]);
  });

  it("when the alternative is itself wanted it counts for both, as one candidate", () => {
    const { candidates } = build(["Y1"], ["X1", "Y1"]);
    expect(candidates.map(({ code }) => code)).toEqual(["X1", "Y1"]);
    expect(candidates[1].fulfils).toEqual(["Y1", "X1"]);
  });

  it("does not chain: what the history fulfilled does not free a third course", () => {
    const chain = worldOf(
      { code: "C1", equivalents: [["B1"]], sections: ["gama"] },
      { code: "B1" },
    );
    const out = candidatesWith(base("C1"), [], {
      ...chain,
      wanted: ["C1"],
      required: ["C1"],
      pinned: {},
      completed: new Set(["B1"]),
      direct: new Set(["A1"]),
    });
    expect(out.required).toEqual(["C1"]);
    const direct = candidatesWith(base("C1"), [], {
      ...chain,
      wanted: ["C1"],
      required: ["C1"],
      pinned: {},
      completed: new Set(["B1"]),
      direct: new Set(["B1"]),
    });
    expect(direct.required).toEqual([]);
  });

  it("a course the history says was fulfilled leaves the candidates", () => {
    const out = candidatesWith(base("X1"), [], {
      ...world,
      wanted: ["X1"],
      required: ["X1"],
      pinned: {},
      completed: new Set(["X1"]),
      direct: new Set(),
    });
    expect(out).toEqual({ candidates: [], required: [] });
  });

  it("with X pinned, a wanted Y accepted for X still never meets it", () => {
    const { candidates } = build(["Y1"], ["X1", "Y1"], {
      pinned: { X1: "X1-1" },
    });
    const y = candidates.find(({ code }) => code === "Y1");
    expect(y?.fulfils).toEqual(["Y1", "X1"]);
  });

  it("lets an alternative with unknown prerequisites in once it was accepted", () => {
    const unknown = worldOf(
      { code: "U1", equivalents: [["U2"]], sections: ["gama"] },
      { code: "U2", sections: ["gama"], prerequisites: null },
    );
    const out = candidatesWith(base("U1"), ["U2"], {
      ...unknown,
      wanted: ["U1"],
      required: ["U1"],
      pinned: {},
      completed: null,
    });
    expect(out.candidates.map(({ code }) => code)).toEqual(["U1", "U2"]);
  });

  it("leaves the base candidates as they were", () => {
    const given = base("X1");
    const copy = structuredClone(given);
    build(["Y1"], ["X1"], { base: given });
    expect(given).toEqual(copy);
  });

  it("takes out the wanted course when a wanted alternative to it is pinned", () => {
    const { candidates } = build(["Y1"], ["X1", "Y1"], {
      pinned: { Y1: "Y1-1" },
    });
    expect(candidates.map(({ code }) => code)).toEqual(["Y1"]);
  });

  it("takes out another alternative that shares a course with the pinned one", () => {
    const { candidates } = build(["Y1", "Y2"], ["X1", "X2"], {
      pinned: { Y2: "Y2-1" },
    });
    expect(candidates.map(({ code }) => code)).toEqual(["X1", "Y2"]);
  });

  it("takes out the wanted course when its accepted alternative is pinned", () => {
    const { candidates, required } = build(["Y1"], ["X1", "X3"], {
      pinned: { Y1: "Y1-1" },
    });
    expect(candidates.map(({ code }) => code)).toEqual(["X3", "Y1"]);
    expect(required).toEqual(["X1", "X3"]);
  });
});

describe("an accepted alternative counted as fulfilled but not taken", () => {
  it("never goes back into the schedules", () => {
    const world = worldOf(
      { code: "AAA0001", equivalents: [["BBB0001"]], sections: ["gama"] },
      { code: "BBB0001", sections: ["gama"] },
    );
    const built = candidatesWith([], ["BBB0001"], {
      ...world,
      wanted: ["AAA0001"],
      required: [],
      pinned: {},
      completed: new Set(["BBB0001"]),
      direct: new Set(),
    });
    expect(built.candidates).toEqual([]);
  });
});
