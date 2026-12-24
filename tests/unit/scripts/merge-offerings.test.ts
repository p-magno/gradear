import { describe, expect, it } from "vitest";
import {
  type OfferingFile,
  MAX_COMPRESSED_BYTES,
  checkSize,
  mergeOfferings,
  withFreshSeats,
} from "../../../scripts/merge-offerings.mjs";

const section = (id: string, professor = "ANA") => ({
  id,
  professors: [professor],
  meetingTimes: "35M12",
  campus: "gama",
  room: null,
  seats: null,
});
const course = (code: string, ...sections: ReturnType<typeof section>[]) => ({
  code,
  name: code,
  hours: 60,
  sections,
});
const file = (
  collectedAt: string,
  ...courses: ReturnType<typeof course>[]
): OfferingFile => ({
  schemaVersion: 1,
  university: "unb",
  term: "2027.1",
  collectedAt,
  courses,
});

describe("mergeOfferings", () => {
  it("gives back a single file as it came", () => {
    const only = file("2026-12-19", course("A1", section("01")));
    expect(mergeOfferings([only])).toEqual(only);
    expect(JSON.stringify(mergeOfferings([only]))).toBe(JSON.stringify(only));
  });

  it("keeps the courses of every file once, in the order they appear", () => {
    const merged = mergeOfferings([
      file(
        "2026-12-19",
        course("A1", section("01")),
        course("B2", section("01")),
      ),
      file("2026-12-18", course("C3", section("01"))),
    ]);
    expect(merged.courses.map(({ code }) => code)).toEqual(["A1", "B2", "C3"]);
  });

  it("joins the sections of a course found in two files", () => {
    const merged = mergeOfferings([
      file("2026-12-19", course("A1", section("01"))),
      file("2026-12-19", course("A1", section("02"))),
    ]);
    expect(merged.courses).toHaveLength(1);
    expect(merged.courses[0].sections.map(({ id }) => id)).toEqual([
      "01",
      "02",
    ]);
  });

  it("keeps the section of the newer file when both have the same one", () => {
    const old = file("2026-12-10", course("A1", section("01", "OLD")));
    const recent = file("2026-12-19", course("A1", section("01", "NEW")));
    for (const files of [
      [old, recent],
      [recent, old],
    ]) {
      const [only] = mergeOfferings(files).courses[0].sections;
      expect(only.professors).toEqual(["NEW"]);
    }
  });

  it("shows the oldest collection date as the date of the data", () => {
    const merged = mergeOfferings([
      file("2026-12-19", course("A1", section("01"))),
      file("2026-12-10", course("B2", section("01"))),
      file("2026-12-15", course("C3", section("01"))),
    ]);
    expect(merged.collectedAt).toBe("2026-12-10");
  });

  it("refuses files of different terms", () => {
    const other = { ...file("2026-12-19"), term: "2027.2" };
    expect(() => mergeOfferings([file("2026-12-19"), other])).toThrow(/term/);
  });

  it("refuses an empty list", () => {
    expect(() => mergeOfferings([])).toThrow(/no offering file/i);
  });
});

describe("mergeOfferings hours", () => {
  const withHours = (hours: number | null, id: string, at = "2026-12-19") =>
    file(at, { ...course("A1", section(id)), hours } as never);

  it("keeps the known hours when the other file does not know them", () => {
    for (const files of [
      [withHours(60, "01", "2026-12-10"), withHours(null, "02")],
      [withHours(null, "01", "2026-12-10"), withHours(60, "02")],
      [withHours(null, "02"), withHours(60, "01", "2026-12-10")],
    ]) {
      const [merged] = mergeOfferings(files).courses;
      expect(merged.hours).toBe(60);
      expect(merged.sections).toHaveLength(2);
    }
  });

  it("refuses two different known hours, naming the course", () => {
    expect(() =>
      mergeOfferings([withHours(60, "01"), withHours(90, "02")]),
    ).toThrow(/A1.*60.*90/);
  });
});

describe("checkSize", () => {
  it("leaves room for the official pass rates", () => {
    expect(MAX_COMPRESSED_BYTES).toBe(350 * 1024);
  });

  it("accepts a file at the limit and refuses one above it", () => {
    expect(() => checkSize(MAX_COMPRESSED_BYTES)).not.toThrow();
    expect(() => checkSize(MAX_COMPRESSED_BYTES + 1)).toThrow(/350 KB/);
  });
});

describe("withFreshSeats", () => {
  const seats = { offered: 40, taken: 10 };
  const read = (collectedAt: string, term = "2027.1") => {
    const [course1] = file(collectedAt, course("A1", section("01"))).courses;
    const sections = [{ ...course1.sections[0], seats }];
    const dated = { ...file(collectedAt), term };
    return withFreshSeats({
      ...dated,
      courses: [{ ...course1, sections }],
    }).courses[0].sections[0].seats;
  };
  it("drops the seats read before the first result", () => {
    expect(read("2027-02-22")).toBeNull();
    expect(read("2027-03-02")).toBeNull();
  });
  it("keeps the ones read from the result on, with their day", () => {
    expect(read("2027-03-03")).toEqual({ ...seats, at: "2027-03-03" });
    expect(read("2027-03-10")).toEqual({ ...seats, at: "2027-03-10" });
  });
  it("shows no seats in a term whose dates it does not know", () => {
    expect(read("2027-08-10", "2027.2")).toBeNull();
  });
});
