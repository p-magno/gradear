import { describe, expect, it } from "vitest";
import { termEnd } from "../../../src/adapters/unb/terms";
import { isRecent, pairOf } from "../../../src/questionnaire/eligible";
import { openTerms } from "../../../src/questionnaire/open";

const at = (day: string) => new Date(`${day}T12:00:00Z`);
const unknown = () => null;

describe("the terms of the open page", () => {
  it("goes back two years, newest first, across the turn of a year", () => {
    expect(openTerms(at("2027-03-01"), unknown)).toEqual([
      "2026.2",
      "2026.1",
      "2025.2",
      "2025.1",
    ]);
    expect(openTerms(at("2026-12-24"), unknown)).toEqual([
      "2026.1",
      "2025.2",
      "2025.1",
      "2024.2",
    ]);
  });

  it("has the current term only once its classes are known to be over", () => {
    const end = (day: string) => () => at(day);
    expect(openTerms(at("2027-07-20"), end("2027-07-16"))[0]).toBe("2027.1");
    expect(openTerms(at("2027-07-16"), end("2027-07-16"))[0]).toBe("2027.1");
    expect(openTerms(at("2027-07-15"), end("2027-07-16"))[0]).toBe("2026.2");
  });

  it("offers nothing the invitation would call old", () => {
    for (const day of ["2026-12-24", "2027-01-01", "2027-08-01"])
      for (const term of openTerms(at(day), () => at(day)))
        expect(isRecent(term, at(day))).toBe(true);
  });
});

it("knows the end of a term up to the last minute of its last day in Brasília", () => {
  expect(termEnd("2027.1")).toEqual(new Date("2027-07-17T02:59:59Z"));
  expect(termEnd("2026.2")).toEqual(new Date("2026-12-15T02:59:59Z"));
  expect(termEnd("2031.2")).toBeNull();
});

it("offers 2026.2 from the end of its last day of classes, 14/12/2026", () => {
  const first = (now: string) => openTerms(new Date(now), termEnd)[0];
  expect(first("2026-12-15T02:59:58Z")).toBe("2026.1");
  expect(first("2026-12-15T02:59:59Z")).toBe("2026.2");
  expect(first("2026-12-28T12:00:00Z")).toBe("2026.2");
});

it("writes a pair the same way with or without accents", () => {
  expect(pairOf({ course: "TST0001", professor: "Inês  Prado" })).toBe(
    "TST0001|INES PRADO",
  );
});
