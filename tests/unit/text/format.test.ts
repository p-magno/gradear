import { describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";
import {
  campusName,
  describeDays,
  describeSeatsDay,
  describeTimes,
  inCampusPhrase,
  listOf,
  personName,
  plural,
} from "../../../src/text/format";
import type { Section } from "../../../src/engine/section";

const section = (times: string): Section => ({
  course: "A",
  id: "01",
  campus: "gama",
  room: null,
  seats: null,
  professors: [],
  ...parseMeetingTimes(times),
});

describe("describeTimes", () => {
  it.each([
    ["35T23", "ter e qui 14:00–15:50"],
    ["35M5 35T1", "ter e qui 12:00–13:50"],
    ["246M12", "seg, qua e sex 08:00–09:50"],
    ["2M12 4T4", "seg 08:00–09:50, qua 16:00–16:55"],
    ["2M1 2M3", "seg 08:00–08:55, seg 10:00–10:55"],
  ])("%s", (times, text) => {
    expect(describeTimes(section(times))).toBe(text);
  });
});

describe("meetings in any order", () => {
  const meetings = (...slots: [number, number, string, string][]) => ({
    ...section("2M1"),
    meetings: slots.map(([day, block, starts, ends]) => ({
      day,
      block,
      starts,
      ends,
    })),
  });

  it("joins the blocks of a class however they are listed", () => {
    const listedBackwards = meetings(
      [0, 2, "10:00", "10:55"],
      [0, 1, "09:00", "09:50"],
      [0, 0, "08:00", "08:55"],
    );
    expect(describeTimes(listedBackwards)).toBe("seg 08:00–10:55");
  });
  it("never joins the blocks of two different days", () => {
    expect(describeTimes(section("2M1 3M2"))).toBe(
      "seg 08:00–08:55, ter 08:55–09:50",
    );
  });
  it("names the days in the order of the week", () => {
    expect(describeDays([section("6M1"), section("2M1")])).toBe("seg e sex");
  });
});

describe("describeSeatsDay", () => {
  it("says the day the seats were read, and nothing when unknown", () => {
    expect(describeSeatsDay("2027-03-05")).toBe(" em 05/03");
    expect(describeSeatsDay()).toBe("");
  });
});

describe("inCampusPhrase", () => {
  it.each([
    [["darcy-ribeiro"], "no Darcy"],
    [["gama"], "em Gama"],
    [["darcy-ribeiro", "gama"], "em Darcy Ribeiro e Gama"],
    [["gama", "unknown"], "em Gama"],
    [["unknown"], "em campus não informado"],
  ])("%j -> %s", (campuses, phrase) => {
    expect(inCampusPhrase(campuses)).toBe(phrase);
  });
});

describe("other texts", () => {
  it("lists the days of a whole schedule once", () => {
    expect(describeDays([section("24M1"), section("47T2")])).toBe(
      "seg, qua e sáb",
    );
  });
  it("joins words the Portuguese way", () => {
    expect([listOf([]), listOf(["a"]), listOf(["a", "b"])]).toEqual([
      "",
      "a",
      "a e b",
    ]);
  });
  it("uses the plural and the thousands point", () => {
    expect(plural(1, "grade", "grades")).toBe("1 grade");
    expect(plural(1368, "grade", "grades")).toBe("1.368 grades");
  });
  it("writes people's names without shouting", () => {
    expect(personName("LIA D'ÁVILA DOS SANTOS E SILVA")).toBe(
      "Lia D'Ávila dos Santos e Silva",
    );
  });
  it("keeps the small words of a name small, without the final s too", () => {
    expect(personName("ANA DA SILVA DE SOUZA DO VALE")).toBe(
      "Ana da Silva de Souza do Vale",
    );
  });
  it("says when the campus is unknown", () => {
    expect(campusName("darcy-ribeiro")).toBe("Darcy Ribeiro");
    expect(campusName("unknown")).toBe("campus não informado");
  });
});
