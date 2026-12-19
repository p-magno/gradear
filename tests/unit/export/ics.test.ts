import { describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";
import { termDates } from "../../../src/adapters/unb/terms";
import type { Section } from "../../../src/engine/section";
import { scheduleToIcs } from "../../../src/export/ics";

const section = (course: string, times: string): Section => ({
  course,
  id: "02",
  campus: "gama",
  room: "S1",
  seats: null,
  professors: ["LIA NOGUEIRA"],
  ...parseMeetingTimes(times),
});
const names = new Map([["FGA0146", "Estruturas de Dados 1; teoria"]]);
const dates = { first: "2027-03-15", last: "2027-07-16" };

describe("scheduleToIcs", () => {
  const ics = scheduleToIcs([section("FGA0146", "35T23 6M1")], names, dates);
  const lines = ics.split("\r\n");

  it("is a calendar that phones and Google import", () => {
    expect(lines[0]).toBe("BEGIN:VCALENDAR");
    expect(lines).toContain("VERSION:2.0");
    expect(lines.at(-2)).toBe("END:VCALENDAR");
    expect(ics.endsWith("\r\n")).toBe(true);
  });
  it("repeats each class every week until the last day of the term", () => {
    expect(lines.filter((l) => l === "BEGIN:VEVENT")).toHaveLength(3);
    expect(lines).toContain("DTSTART;TZID=America/Sao_Paulo:20270316T140000");
    expect(lines).toContain("DTEND;TZID=America/Sao_Paulo:20270316T155000");
    expect(lines).toContain("RRULE:FREQ=WEEKLY;UNTIL=20270717T025959Z");
  });
  it("starts each weekday on its first date inside the term", () => {
    expect(lines).toContain("DTSTART;TZID=America/Sao_Paulo:20270318T140000");
    expect(lines).toContain("DTSTART;TZID=America/Sao_Paulo:20270319T080000");
  });
  it("escapes what the format reserves", () => {
    expect(lines).toContain("SUMMARY:Estruturas de Dados 1\\; teoria");
    expect(lines).toContain("LOCATION:Gama\\, sala S1");
  });
  it("gives every event its own identifier", () => {
    const ids = lines.filter((l) => l.startsWith("UID:"));
    expect(new Set(ids).size).toBe(3);
  });
});

describe("termDates", () => {
  it("knows 2027.1 from the university calendar", () => {
    expect(termDates("2027.1")).toEqual({
      first: "2027-03-15",
      last: "2027-07-16",
    });
  });
  it("knows nothing of a term not published yet", () => {
    expect(termDates("2031.2")).toBeNull();
  });
});
