import { describe, expect, it } from "vitest";
import { type Find, withRenamed } from "../../../src/curriculum/prerequisites";

const world: Record<string, ReturnType<Find>> = {
  OLD: { name: "Requisitos", equivalents: null },
  NEW: { name: "Requisitos", equivalents: [] },
  OTHER: { name: "Outra", equivalents: [["OLD"]] },
  HALF: { name: "Metade", equivalents: [["OLD", "X"]] },
  ASKED: { name: "Pedida", equivalents: [["A", "B"], ["C"]] },
};
const has = (
  code: string,
  done: readonly string[],
  direct: readonly string[] = done,
) =>
  withRenamed([[code]], (c) => world[c], new Set(done), new Set(direct)).has(
    code,
  );

describe("withRenamed", () => {
  it("keeps what was passed and adds only what was asked for", () => {
    const have = withRenamed(
      [["OLD"], ["ZZZ"]],
      (c) => world[c],
      new Set(["NEW"]),
    );
    expect([...have].sort()).toEqual(["NEW", "OLD"]);
  });
  it("counts a course of the same name", () => {
    expect(has("OLD", ["NEW"])).toBe(true);
    // Nobody took it itself, but the transcript counts it: it is the same course.
    expect(has("OLD", ["NEW"], [])).toBe(true);
  });
  it("counts an equivalent in either direction, whole", () => {
    expect(has("OLD", ["OTHER"])).toBe(true);
    expect(has("OLD", ["HALF"])).toBe(false);
    expect(has("ASKED", ["A"])).toBe(false);
    expect(has("ASKED", ["A", "B"])).toBe(true);
    expect(has("ASKED", ["C"])).toBe(true);
  });
  it("does not take a second step from what was only counted as passed", () => {
    expect(has("OLD", ["OTHER"], [])).toBe(false);
    expect(has("ASKED", ["C"], [])).toBe(false);
  });
  it("does not mistake two unknown courses for the same one", () => {
    expect(has("ZZZ", ["YYY"])).toBe(false);
    // Its equivalents were not published.
    expect(has("ZZZ", ["OLD"])).toBe(false);
  });
});
