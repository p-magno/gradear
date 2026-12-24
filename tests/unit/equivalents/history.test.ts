import { describe, expect, it } from "vitest";
import { completedCodes, directCodes } from "../../../src/equivalents/history";
import type { Transcript } from "../../../src/transcript/types";

const course = (code: string, completed: boolean) => ({
  code,
  name: code,
  hours: 60,
  term: "2026.1",
  status: completed ? ("approved" as const) : ("failed" as const),
  completed,
});

describe("completedCodes", () => {
  it("keeps the courses taken and the ones an equivalence fulfilled", () => {
    const transcript: Transcript = {
      courses: [course("A1", true), course("B2", false)],
      pending: [],
      equivalences: [{ fulfilled: "C3", by: "D4" }],
      warnings: [],
    };
    expect([...(completedCodes(transcript) ?? [])].sort()).toEqual([
      "A1",
      "C3",
    ]);
  });
  it("keeps apart what was taken from what an equivalence fulfilled", () => {
    const transcript: Transcript = {
      courses: [course("A1", true), course("B2", false)],
      pending: [],
      equivalences: [{ fulfilled: "C3", by: "A1" }],
      warnings: [],
    };
    expect([...(directCodes(transcript) ?? [])]).toEqual(["A1"]);
  });
  it("is null without a transcript", () => {
    expect(completedCodes(null)).toBeNull();
    expect(directCodes(null)).toBeNull();
  });
});
