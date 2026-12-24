import { describe, expect, it } from "vitest";
import { readKept } from "../../../src/app/kept/use-kept";

describe("kept weeks", () => {
  const text = (value: unknown) => JSON.stringify(value);

  it("reads the weeks of this term, once each", () => {
    expect(
      readKept(text({ term: "2027.1", weeks: ["a", "a", 3, "b"] }), "2027.1"),
    ).toEqual(["a", "b"]);
  });

  it("leaves out another term and what was edited by hand", () => {
    for (const raw of [
      null,
      "{",
      text({ term: "2026.2", weeks: ["a"] }),
      text({ term: "2027.1", weeks: "a" }),
    ]) {
      expect(readKept(raw, "2027.1")).toEqual([]);
    }
  });
});
