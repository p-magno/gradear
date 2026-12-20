import { describe, expect, it } from "vitest";
import {
  DEFAULT_CAMPUSES,
  inCampuses,
  travelMinutes,
} from "../../../../src/adapters/unb/campus";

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

describe("inCampuses", () => {
  const sections = [
    { id: "01", campus: "gama" },
    { id: "02", campus: "darcy-ribeiro" },
    { id: "03", campus: "unknown" },
  ];
  it("keeps the accepted campuses and the ones nobody informed", () => {
    expect(inCampuses(sections, ["gama"]).map((s) => s.id)).toEqual([
      "01",
      "03",
    ]);
    expect(
      inCampuses(sections, ["gama", "darcy-ribeiro"]).map((s) => s.id),
    ).toEqual(["01", "02", "03"]);
  });
  it("starts at Gama", () => {
    expect(DEFAULT_CAMPUSES).toEqual(["gama"]);
  });
});
