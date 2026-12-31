import { describe, expect, it } from "vitest";
import { CONFIRMED_SHIFTS, shiftOf } from "../../../../src/adapters/unb/shifts";

describe("shiftOf", () => {
  it("tells the day from the night by the degree code, whatever the version", () => {
    expect(shiftOf("8117/1")).toBe("day");
    expect(shiftOf("8150/1")).toBe("night");
    expect(shiftOf("8150/12")).toBe("night");
    expect(shiftOf("5711/1")).toBe("day");
    expect(shiftOf("5720/1")).toBe("night");
  });

  it("tells it of an old version too, by the same degree code", () => {
    expect(shiftOf("3417-antiga-2-2019.2")).toBe("day");
    expect(shiftOf("3476-antiga-2-2017.1")).toBe("night");
    expect(shiftOf("8311-antiga-2-2016.1")).toBeNull();
    expect(shiftOf("direito-bacharelado-2019.2")).toBeNull();
  });

  it("says nothing of a code no document confirms, even when a sibling is confirmed", () => {
    // 1112 is Física too, and 1341 is Matemática: their siblings do not answer for them.
    for (const code of ["4120/2", "4146/2", "3522/1", "1112/2", "1341/2"]) {
      expect(shiftOf(code)).toBeNull();
    }
  });

  it("does not take a code that only starts or ends like a confirmed one", () => {
    for (const code of [
      "81170/1",
      "18117/1",
      "811/7",
      "x8117/1",
      "",
      "constructor/1",
    ]) {
      expect(shiftOf(code)).toBeNull();
    }
  });
});

describe("CONFIRMED_SHIFTS", () => {
  it("keeps, for every code, a public UnB document and where to read it there", () => {
    expect(CONFIRMED_SHIFTS.size).toBeGreaterThan(0);
    for (const [code, { source, where }] of CONFIRMED_SHIFTS) {
      expect(code).toMatch(/^\d{3,5}$/);
      expect(source).toMatch(/^https:\/\/[a-z]+\.unb\.br\/\S+$/);
      expect(source).not.toContain("sigaa");
      expect(where).toMatch(/\S/);
    }
  });
});
