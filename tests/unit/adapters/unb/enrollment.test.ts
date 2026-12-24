import { describe, expect, it } from "vitest";
import { seatRule } from "../../../../src/adapters/unb/enrollment";

const rule = (instant: string) => seatRule("2027.1", new Date(instant));

describe("seatRule", () => {
  it("may reserve seats before and during the first request", () => {
    expect(rule("2026-12-24T10:00:00-03:00")).toBe("reserved");
    expect(rule("2027-02-24T00:00:00-03:00")).toBe("reserved");
  });

  it("still may between the first result and the second round, which comes next", () => {
    expect(rule("2027-03-03T12:00:00-03:00")).toBe("reserved");
    expect(rule("2027-03-05T00:00:00-03:00")).toBe("reserved");
  });

  it("may reserve seats until the last second of the second round", () => {
    expect(rule("2027-03-08T23:59:59-03:00")).toBe("reserved");
    expect(rule("2027-03-09T00:00:00-03:00")).toBeNull();
  });

  it("says nothing from the second result, at noon, until the extraordinary enrollment opens at 14h", () => {
    expect(rule("2027-03-10T12:00:00-03:00")).toBeNull();
    expect(rule("2027-03-10T13:59:59-03:00")).toBeNull();
    expect(rule("2027-03-10T14:00:00-03:00")).toBe("first-come");
  });

  it("is first come, first served until the end of the last day", () => {
    expect(rule("2027-03-15T23:59:59-03:00")).toBe("first-come");
    expect(rule("2027-03-16T00:00:00-03:00")).toBeNull();
  });

  it("follows the instant, not the calendar day of the device", () => {
    // 14h of 10/03 in Brasília is already the 11th in Tokyo and still the morning in Los Angeles.
    expect(rule("2027-03-11T01:59:59+09:00")).toBeNull();
    expect(rule("2027-03-11T02:00:00+09:00")).toBe("first-come");
    expect(rule("2027-03-10T08:59:59-08:00")).toBeNull();
    expect(rule("2027-03-10T09:00:00-08:00")).toBe("first-come");
  });

  it("knows nothing of a term without registered dates", () => {
    expect(seatRule("2027.2", new Date("2027-03-06T12:00:00Z"))).toBeNull();
    expect(seatRule("2027.2", new Date("2027-03-12T12:00:00Z"))).toBeNull();
  });
});
