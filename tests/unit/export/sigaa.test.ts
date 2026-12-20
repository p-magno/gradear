import { describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";
import type { Section } from "../../../src/engine/section";
import { sigaaLine, sigaaText } from "../../../src/export/sigaa";

const section = (course: string, id: string): Section => ({
  course,
  id,
  campus: "gama",
  room: null,
  seats: null,
  professors: [],
  ...parseMeetingTimes("24M12"),
});

describe("sigaa text", () => {
  it("writes the code and the Section as SIGAA asks for them", () => {
    expect(sigaaLine(section("FGA0001", "02"))).toBe("FGA0001 · Turma 02");
  });
  it("puts one line per Section", () => {
    expect(sigaaText([section("A", "01"), section("B", "03")])).toBe(
      "A · Turma 01\nB · Turma 03",
    );
  });
});
