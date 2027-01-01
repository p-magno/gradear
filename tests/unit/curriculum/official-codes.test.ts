import { describe, expect, it } from "vitest";
import { shiftOf } from "../../../src/adapters/unb/shifts";
import { versionLabel } from "../../../src/app/entry/version-name";
import { fromHash } from "../../../src/app/planner/choices";
import { currentVersions } from "../../../src/curriculum/current";
import {
  OFFICIAL_CODES,
  type OfficialCodes,
} from "../../../src/curriculum/official-codes";
import {
  type Curriculum,
  degreesOf,
  findCurriculum,
  readCurricula,
  refusedIn,
} from "../../../src/curriculum/read";

// Invented curricula and an invented list: the real one is only read by the last test (ADR 0066).
const file = (degree: string, code: string, extra: object = {}) => ({
  degree,
  code,
  effectiveFrom: /\d{4}\.\d$/.exec(code)?.[0],
  courses: [{ code: "TST0001", name: "INVENTADA", hours: 60, mandatory: true }],
  ...extra,
});
const old = (degree: string, code: string, term: unknown, extra = {}) =>
  file(degree, code, {
    effectiveFrom: term,
    confidence: "hours-match",
    ...extra,
  });
const codes = (curricula: readonly Curriculum[]) =>
  curricula.map(({ code }) => code);

const PROVISIONAL = "curso-bacharelado-2019.2";
const LIST: OfficialCodes = new Map([
  [PROVISIONAL, "1111/1"],
  ["3417-antiga-2-2019.2", "3417/5"],
]);
const copy = file("CURSO", `nf-${PROVISIONAL}`);
const official = file("CURSO", "1111/1", { effectiveFrom: "2019.2" });
const unreadable = { courses: [] };

describe("a provisional code with its official one in the list", () => {
  const read = (...curricula: unknown[]) => readCurricula({ curricula }, LIST);

  it("finds the official curriculum, once it is loaded", () => {
    const loaded = read(copy, official);
    expect(findCurriculum(loaded, PROVISIONAL, LIST)?.code).toBe("1111/1");
    expect(findCurriculum(loaded, "1111/1", LIST)?.code).toBe("1111/1");
    expect(findCurriculum(read(official), PROVISIONAL, LIST)?.code).toBe(
      "1111/1",
    );
  });

  it("finds the very code first, and nothing when neither is loaded", () => {
    const both = [...read(official), ...read(copy)];
    expect(findCurriculum(both, PROVISIONAL, LIST)?.code).toBe(PROVISIONAL);
    expect(findCurriculum(read(copy), PROVISIONAL, LIST)?.code).toBe(
      PROVISIONAL,
    );
    const other = read(file("OUTRO", "2222/1"));
    expect(findCurriculum(other, PROVISIONAL, LIST)).toBeUndefined();
    expect(findCurriculum(other, "curso-bacharelado-2017.1", LIST)).toBe(
      undefined,
    );
  });

  it("shows the curriculum once: the official, and the provisional only until it is loaded", () => {
    const another = file("CURSO", "nf-curso-bacharelado-2017.1");
    expect(codes(read(copy, another, official))).toEqual([
      "1111/1",
      "curso-bacharelado-2017.1",
    ]);
    expect(codes(read(copy, another))).toEqual([
      PROVISIONAL,
      "curso-bacharelado-2017.1",
    ]);
    // Another version of the degree with a number is not the one in the list.
    expect(codes(read(copy, file("CURSO", "1111/2")))).toEqual([
      "1111/2",
      PROVISIONAL,
    ]);
  });

  it("goes by the code, even when SIGAA writes the degree in another way", () => {
    const renamed = { ...official, degree: "CURSO (BACHARELADO)" };
    expect(codes(read(copy, renamed))).toEqual(["1111/1"]);
  });

  it("keeps the provisional one while the official cannot be read, and says so", () => {
    const data = { curricula: [copy, { ...official, ...unreadable }] };
    expect(codes(readCurricula(data, LIST))).toEqual([PROVISIONAL]);
    expect(refusedIn(data, LIST)).toEqual(["1111/1"]);
  });

  it("does not call refused a copy whose official is there", () => {
    const broken = { ...copy, ...unreadable };
    expect(refusedIn({ curricula: [broken, official] }, LIST)).toEqual([]);
    expect(refusedIn({ curricula: [broken] }, LIST)).toEqual(["Curso 2019.2"]);
  });
});

describe("the three old versions that were already published", () => {
  const PUBLISHED = [
    ["HISTÓRIA", "3417/-2", "2019.2", "3417-antiga-2-2019.2", "2019.2 diurno"],
    ["HISTÓRIA", "3476/-2", "2017.1", "3476-antiga-2-2017.1", "2017.1 noturno"],
    ["JORNALISMO", "8311/-2", "2016.1", "8311-antiga-2-2016.1", "2016.1"],
  ] as const;
  const none: OfficialCodes = new Map();

  it.each(PUBLISHED)(
    "%s %s stays when another version has a number, after it and never the current one",
    (degree, code, term, provisional, label) => {
      const numbered = file(degree, "9999/1", { effectiveFrom: "2010.1" });
      const data = { curricula: [old(degree, code, term), numbered] };
      const [{ versions }] = degreesOf(readCurricula(data, none));
      expect(codes(versions)).toEqual(["9999/1", provisional]);
      expect(findCurriculum(versions, provisional, none)?.code).toBe(
        provisional,
      );
      const current = currentVersions(versions, 2027, shiftOf);
      expect(
        versions.map((one) =>
          versionLabel(one, versions, current.has(one.code)),
        ),
      ).toEqual(["9999/1 (atual)", label]);
    },
  );

  it.each(PUBLISHED)(
    "%s %s is told when it cannot be read, as it should be in the list",
    (degree, code, term) => {
      const numbered = file(degree, "9999/1", { effectiveFrom: "2010.1" });
      const name = degree[0] + degree.slice(1).toLowerCase();
      const refused = (from: unknown, extra: object) =>
        refusedIn(
          { curricula: [old(degree, code, from, extra), numbered] },
          none,
        );
      expect(refused(term, unreadable)).toEqual([`${name} ${term}`]);
      // Without the term that names it, it is still one of the three.
      expect(refused(null, {})).toEqual([name]);
      expect(refused(term, {})).toEqual([]);
    },
  );

  it("leave when their own official code is loaded", () => {
    const [day, night] = PUBLISHED.map(([degree, code, term]) =>
      old(degree, code, term),
    );
    const numbered = file("HISTÓRIA", "3417/5", { effectiveFrom: "2019.2" });
    const loaded = readCurricula({ curricula: [day, night, numbered] }, LIST);
    expect(codes(loaded)).toEqual(["3417/5", "3476-antiga-2-2017.1"]);
    expect(findCurriculum(loaded, "3417-antiga-2-2019.2", LIST)?.code).toBe(
      "3417/5",
    );
    for (const from of ["2019.2", null]) {
      const broken = old("HISTÓRIA", "3417/-2", from, unreadable);
      expect(refusedIn({ curricula: [broken, numbered] }, LIST)).toEqual([]);
    }
  });

  it.each(["3417/-1", "3417/-20", "1111/-2"])(
    "any other, such as %s, still leaves a degree that has one with a number",
    (code) => {
      const numbered = file("HISTÓRIA", "9999/1", { effectiveFrom: "2010.1" });
      const one = old("HISTÓRIA", code, "2019.2");
      const data = { curricula: [one, numbered] };
      expect(codes(readCurricula(data, none))).toEqual(["9999/1"]);
      const broken = { ...one, ...unreadable };
      expect(refusedIn({ curricula: [broken, numbered] }, none)).toEqual([]);
    },
  );
});

/** The lines nobody could use: each side has to be a code the address opens, as it is written. */
function wrongLines(list: OfficialCodes) {
  const opens = (code: string, value = code) =>
    fromHash(`#m=${encodeURIComponent(value)}`).curriculum === code;
  return [...list]
    .filter(
      ([provisional, code]) =>
        provisional.startsWith("nf-") ||
        !opens(provisional) ||
        !code.includes("/") ||
        !opens(code, code.replace("/", "-")),
    )
    .map(([provisional]) => provisional);
}

describe("the list itself", () => {
  it("has only lines the site can use", () => {
    expect(wrongLines(OFFICIAL_CODES)).toEqual([]);
  });

  it.each([
    ["the code of the data", "nf-direito-bacharelado-2019.2", "1234/1"],
    ["the negative number", "3417/-2", "1234/1"],
    ["no term", "direito-bacharelado", "1234/1"],
    ["a number on both sides", "1234/1", "1234/1"],
    ["a space", "direito-bacharelado-2019.2 ", "1234/1"],
    ["a provisional code as the official", PROVISIONAL, PROVISIONAL],
    ["the official as the address writes it", PROVISIONAL, "1234-1"],
    ["a negative official", PROVISIONAL, "1234/-1"],
    ["the official with its term", PROVISIONAL, "1234/1 - 2019.2"],
    ["the official with a space", PROVISIONAL, "1234 / 1"],
    ["no official", PROVISIONAL, ""],
  ])("would be caught with %s", (_, provisional, code) => {
    expect(wrongLines(new Map([...LIST, [provisional, code]]))).toEqual([
      provisional,
    ]);
  });

  it("accepts a copy and an old version", () => {
    expect(wrongLines(LIST)).toEqual([]);
  });
});
