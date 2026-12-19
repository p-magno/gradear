import { describe, expect, it } from "vitest";
import { travelMinutes } from "../../../../src/adapters/unb/campus";

describe("travelMinutes", () => {
  it("is zero inside one campus", () => {
    expect(travelMinutes("gama", "gama")).toBe(0);
  });
  it("is ninety minutes between two campuses, both ways", () => {
    expect(travelMinutes("gama", "darcy-ribeiro")).toBe(90);
    expect(travelMinutes("darcy-ribeiro", "gama")).toBe(90);
  });
  it("is zero when a campus is unknown: only what is certainly impossible is cut", () => {
    expect(travelMinutes("gama", "unknown")).toBe(0);
    expect(travelMinutes("unknown", "gama")).toBe(0);
  });
});
