import { describe, expect, it } from "vitest";
import { mergeOfferings } from "../../../scripts/merge-offerings.mjs";
import { readCatalog } from "../../../src/adapters/unb/catalog";
import { readOffering } from "../../../src/adapters/unb/offering";
import {
  type Baseline,
  buildBaseline,
  computeBaselineChanges,
  courseHasChange,
  lostSavedIn,
  parseBaseline,
  readBaselineChanges,
  reconcileBaselineChanges,
  sectionBadgeFor,
  shortBrazilianDay,
} from "../../../src/news/baseline-changes";
import { type Listed, rawList, rawTerm } from "../../fixtures/class-list";

type Courses = Readonly<Record<string, Listed>>;

const DEC19 = "2026-12-19";
const DEC21 = "2026-12-21";
const JAN18 = "2027-01-18";

const A = { sections: { "01": "24M12" } };
const A2 = { sections: { "01": "24M12", "02": "35T23" } };
const OTHER = { sections: { "01": "6N12" } };

function makeWorld(
  courses: Courses,
  at = JAN18,
  missing?: Parameters<typeof rawTerm>[1],
) {
  const raw = rawTerm(rawList(courses, at), missing);
  return {
    raw,
    offering: readOffering(raw.offering),
    catalog: readCatalog(raw),
  };
}

function makeBaseline(
  files: readonly { courses: Courses; at: string }[],
  missing?: Parameters<typeof rawTerm>[1],
): Baseline {
  const allCourses: Record<string, Listed> = {};
  for (const file of files) Object.assign(allCourses, file.courses);
  const raw = rawTerm(rawList(allCourses, files[0]?.at ?? DEC19), missing);
  const catalog = readCatalog(raw);
  const offeringFiles = files.map(({ courses, at }) => rawList(courses, at));
  return buildBaseline(
    mergeOfferings(offeringFiles as Parameters<typeof mergeOfferings>[0]),
    catalog,
    offeringFiles,
  );
}

describe("buildBaseline and parseBaseline", () => {
  it("keeps only code, name, unit, unit reading day and section times without professors, rooms or seats", () => {
    const baseline = makeBaseline([
      {
        at: DEC19,
        courses: {
          FGA0001: {
            name: "ESTRUTURAS DE DADOS 1",
            unit: "FCTE",
            sections: {
              "01": {
                meetingTimes: "24M12",
                professors: ["DOCENTE SECRETO"],
                room: "S1",
                seats: { offered: 40, taken: 10 },
              },
            },
          },
        },
      },
      {
        at: DEC21,
        courses: {
          MAT0025: {
            name: "CÁLCULO 1",
            unit: "MAT",
            sections: { "01": "35T23", "02": "" },
          },
        },
      },
    ]);

    expect(baseline.version).toBe(1);
    expect(baseline.term).toBe("2027.1");
    expect(baseline.units).toEqual({ FCTE: DEC19, MAT: DEC21 });
    expect(baseline.courses.FGA0001).toEqual({
      at: DEC19,
      name: "Estruturas de Dados 1",
      unit: "FCTE",
      sections: { "01": "3.0.3.0.0.0" },
    });
    expect(baseline.courses.MAT0025).toEqual({
      at: DEC21,
      name: "Cálculo 1",
      unit: "MAT",
      sections: { "01": "0.c0.0.c0.0.0", "02": "" },
    });
    const text = JSON.stringify(baseline);
    expect(text).not.toContain("DOCENTE SECRETO");
    expect(text).not.toContain("S1");
    expect(text).not.toContain("seats");
    expect(parseBaseline(text, "2027.1")).toEqual(baseline);
  });

  it("rejects invalid JSON, wrong version, wrong term or bad dates with a clear error", () => {
    const good = makeBaseline([{ at: DEC19, courses: { FGA0001: A } }]);
    expect(() => parseBaseline("{broken", "2027.1")).toThrow(/baseline/i);
    expect(() =>
      parseBaseline(JSON.stringify({ ...good, version: 2 }), "2027.1"),
    ).toThrow(/version/i);
    expect(() => parseBaseline(JSON.stringify(good), "2027.2")).toThrow(
      /2027\.2/,
    );
    expect(() =>
      parseBaseline(
        JSON.stringify({ ...good, units: { FCTE: "ontem" } }),
        "2027.1",
      ),
    ).toThrow(/unit/i);
    expect(() =>
      parseBaseline(JSON.stringify({ ...good, courses: null }), "2027.1"),
    ).toThrow(/courses/i);
    // Item 6: impossible dates and sections as array must fail the build
    expect(() =>
      parseBaseline(
        JSON.stringify({ ...good, units: { FCTE: "2026-99-99" } }),
        "2027.1",
      ),
    ).toThrow(/unit/i);
    expect(() =>
      parseBaseline(
        JSON.stringify({
          ...good,
          courses: {
            FGA0001: { ...good.courses.FGA0001, at: "2026-99-99" },
          },
        }),
        "2027.1",
      ),
    ).toThrow(/invalid/i);
    expect(() =>
      parseBaseline(
        JSON.stringify({
          ...good,
          courses: {
            FGA0001: { ...good.courses.FGA0001, sections: [] },
          },
        }),
        "2027.1",
      ),
    ).toThrow(/sections|invalid/i);
  });

  it("keeps the newer reading when the same section appears in two files (same rule as mergeOfferings)", () => {
    // Newer file comes first in array order, older file comes second
    const baseline = makeBaseline([
      {
        at: DEC21,
        courses: {
          FGA0001: { sections: { "01": "35T23" } },
        },
      },
      {
        at: DEC19,
        courses: {
          FGA0001: { sections: { "01": "24M12" } },
        },
      },
    ]);
    expect(baseline.courses.FGA0001.at).toBe(DEC19);
    // Must keep 35T23 (from DEC21), not 24M12 (from DEC19)
    expect(baseline.courses.FGA0001.sections["01"]).toBe("0.c0.0.c0.0.0");
  });

  it("reuses known hours via mergeOfferings when a newer file has null hours", () => {
    const baseline = makeBaseline([
      {
        at: DEC19,
        courses: {
          FGA0001: { hours: 60, sections: { "01": "24M12" } },
        },
      },
      {
        at: DEC21,
        courses: {
          FGA0001: { hours: null, sections: { "01": "35T23" } },
        },
      },
    ]);
    expect(baseline.courses.FGA0001.at).toBe(DEC19);
    expect(baseline.courses.FGA0001.sections["01"]).toBe("0.c0.0.c0.0.0");
  });
});

describe("computeBaselineChanges", () => {
  it("marks opened sections, placed sections, moved sections, gone sections and unplaced sections with the unit day", () => {
    const baseline = makeBaseline([
      {
        at: DEC19,
        courses: {
          FGA0001: { sections: { "01": "24M12", "02": "35T23" } },
          FGA0002: { sections: { "01": "" } },
          FGA0009: OTHER,
        },
      },
      {
        at: DEC21,
        courses: {
          MAT0025: { unit: "MAT", sections: { "01": "24M12", "02": "35T23" } },
        },
      },
    ]);
    const now = makeWorld(
      {
        FGA0001: { sections: { "01": "35N12", "03": "46T23" } },
        FGA0002: { sections: { "01": "24M12" } },
        FGA0003: { sections: { "01": "24T23" } },
        FGA0009: OTHER,
        MAT0025: { unit: "MAT", sections: { "01": "", "02": "35T23" } },
      },
      JAN18,
    );

    const diff = computeBaselineChanges(baseline, now);
    expect(diff.version).toBe(1);
    expect(diff.term).toBe("2027.1");
    expect(diff.at).toBe(JAN18);
    expect(diff.courses.FGA0001).toEqual({
      since: DEC19,
      opened: ["03"],
      moved: { "01": "seg e qua 08:00–09:50" },
      gone: { "02": "ter e qui 14:00–15:50" },
    });
    expect(diff.courses.FGA0002).toEqual({
      since: DEC19,
      opened: ["01"],
      placed: ["01"],
    });
    // First section of a course that had none in a unit already present in the baseline
    expect(diff.courses.FGA0003).toEqual({
      since: DEC19,
      opened: ["01"],
    });
    expect(diff.courses.MAT0025).toEqual({
      since: DEC21,
      unplaced: { "01": "seg e qua 08:00–09:50" },
    });
    expect(diff.courses.FGA0009).toBeUndefined();
  });

  describe("silence cases (same as ADR 0063)", () => {
    it("is completely silent when nothing changed", () => {
      const baseline = makeBaseline([{ at: DEC19, courses: { FGA0001: A2 } }]);
      const now = makeWorld({ FGA0001: A2 }, JAN18);
      expect(computeBaselineChanges(baseline, now).courses).toEqual({});
    });

    it("keeps quiet when a unit is read for the first time", () => {
      const baseline = makeBaseline([{ at: DEC19, courses: { FGA0001: A } }]);
      const now = makeWorld(
        {
          FGA0001: A,
          MUS0001: { unit: "MUS", sections: { "01": "24M12" } },
        },
        JAN18,
      );
      expect(computeBaselineChanges(baseline, now).courses).toEqual({});
    });

    it("keeps quiet when a course has unknown unit and appears or disappears", () => {
      const baseline = makeBaseline([
        {
          at: DEC19,
          courses: {
            FGA0009: OTHER,
            FGA0010: { ...A, unit: null },
          },
        },
      ]);
      const now = makeWorld(
        {
          FGA0009: OTHER,
          FGA0011: { ...A, unit: null },
        },
        JAN18,
      );
      expect(computeBaselineChanges(baseline, now).courses).toEqual({});
    });

    it("keeps quiet when an entire unit disappears from the current list", () => {
      const baseline = makeBaseline([
        { at: DEC19, courses: { FGA0001: A } },
        { at: DEC21, courses: { MAT0025: { ...A, unit: "MAT" } } },
      ]);
      const now = makeWorld({ FGA0001: A }, JAN18);
      expect(computeBaselineChanges(baseline, now).courses).toEqual({});
    });

    it("does not mark a new code as opened, and records it as renamed for the old code", () => {
      const baseline = makeBaseline([
        {
          at: DEC19,
          courses: {
            FGA0001: { ...A2, name: "CÁLCULO 1" },
            FGA0009: OTHER,
          },
        },
      ]);
      const now = makeWorld(
        {
          FGA0002: { ...A2, name: "CÁLCULO 1" },
          FGA0009: OTHER,
        },
        JAN18,
      );
      const diff = computeBaselineChanges(baseline, now);
      expect(diff.courses.FGA0002).toBeUndefined();
      expect(diff.courses.FGA0001).toEqual({
        since: DEC19,
        renamed: {
          "01": { was: "seg e qua 08:00–09:50", code: "FGA0002" },
          "02": { was: "ter e qui 14:00–15:50", code: "FGA0002" },
        },
      });
    });

    it("marks old code as gone (not renamed) when the other code already had that section in the baseline", () => {
      const baseline = makeBaseline([
        {
          at: DEC21,
          courses: {
            LET0468: {
              unit: "LET",
              name: "FRANCÊS 1",
              sections: { "01": "24M12" },
            },
            LET0555: {
              unit: "LET",
              name: "FRANCÊS 1",
              sections: { "01": "24M12" },
            },
          },
        },
      ]);
      const now = makeWorld(
        {
          LET0555: {
            unit: "LET",
            name: "FRANCÊS 1",
            sections: { "01": "24M12" },
          },
        },
        JAN18,
      );
      const diff = computeBaselineChanges(baseline, now);
      expect(diff.courses.LET0468).toEqual({
        since: DEC21,
        gone: { "01": "seg e qua 08:00–09:50" },
      });
      expect(diff.courses.LET0555).toBeUndefined();
    });

    it("marks old code as gone and target as placed when target had that section unplaced in the baseline", () => {
      const baseline = makeBaseline([
        {
          at: DEC21,
          courses: {
            LET0468: {
              unit: "LET",
              name: "FRANCÊS 1",
              sections: { "01": "24M12" },
            },
            LET0555: {
              unit: "LET",
              name: "FRANCÊS 1",
              sections: { "01": "" },
            },
          },
        },
      ]);
      const now = makeWorld(
        {
          LET0555: {
            unit: "LET",
            name: "FRANCÊS 1",
            sections: { "01": "24M12" },
          },
        },
        JAN18,
      );
      const diff = computeBaselineChanges(baseline, now);
      expect(diff.courses.LET0468).toEqual({
        since: DEC21,
        gone: { "01": "seg e qua 08:00–09:50" },
      });
      expect(diff.courses.LET0555).toEqual({
        since: DEC21,
        opened: ["01"],
        placed: ["01"],
      });
    });

    it("keeps target silent when old code becomes gone but target unit regressed to an older date", () => {
      const baseline = makeBaseline([
        {
          at: DEC21,
          courses: {
            FGA0001: {
              unit: "FCTE",
              name: "CÁLCULO 1",
              sections: { "01": "24M12" },
            },
            FGA0009: OTHER,
          },
        },
        {
          at: DEC21,
          courses: {
            FGA0002: {
              unit: "MAT",
              name: "CÁLCULO 1",
              sections: { "01": "" },
            },
          },
        },
      ]);
      const now = makeWorld(
        {
          FGA0009: OTHER,
          FGA0002: {
            unit: "MAT",
            name: "CÁLCULO 1",
            sections: { "01": "24M12" },
          },
        },
        DEC19,
      );
      const unitDates = new Map([
        ["FCTE", JAN18],
        ["MAT", DEC19],
      ]);
      const diff = computeBaselineChanges(baseline, now, unitDates);
      expect(diff.courses.FGA0001).toEqual({
        since: DEC21,
        gone: { "01": "seg e qua 08:00–09:50" },
      });
      expect(diff.courses.FGA0002).toBeUndefined();
    });

    it("keeps quiet when only professor, room, seats or meeting-time order changed", () => {
      const baseline = makeBaseline([{ at: DEC19, courses: { FGA0001: A2 } }]);
      const now = makeWorld(
        {
          FGA0001: {
            sections: {
              "02": "35T23",
              "01": {
                meetingTimes: "4M12 2M12",
                professors: ["OUTRO DOCENTE"],
                room: "B2",
                seats: { offered: 50, taken: 50, at: JAN18 },
              },
            },
          },
        },
        JAN18,
      );
      expect(computeBaselineChanges(baseline, now).courses).toEqual({});
    });

    it("keeps quiet when the list went back to an older date than the baseline", () => {
      const baseline = makeBaseline([
        { at: DEC21, courses: { MAT0025: { ...A, unit: "MAT" } } },
      ]);
      const now = makeWorld({ MAT0025: { ...A2, unit: "MAT" } }, DEC19);
      expect(computeBaselineChanges(baseline, now).courses).toEqual({});
    });

    it("does not silence a unit updated in January just because another unit is still from 19/12", () => {
      const baseline = makeBaseline([
        { at: DEC19, courses: { FGA0001: A } },
        { at: DEC21, courses: { MAT0025: { ...A, unit: "MAT" } } },
      ]);
      // offering.collectedAt is still DEC19 (the oldest), while MAT was re-read on JAN18
      const now = makeWorld(
        {
          FGA0001: A,
          MAT0025: { ...A2, unit: "MAT" },
        },
        DEC19,
      );
      const unitDates = new Map([
        ["FCTE", DEC19],
        ["MAT", JAN18],
      ]);
      const diff = computeBaselineChanges(baseline, now, unitDates);
      expect(diff.courses.MAT0025).toEqual({
        since: DEC21,
        opened: ["02"],
      });
      expect(diff.courses.FGA0001).toBeUndefined();
    });
  });
});

describe("browser reader and UI helpers", () => {
  it("reads valid changes and falls back to empty on invalid or mismatched data", () => {
    const valid = {
      version: 1,
      term: "2027.1",
      at: JAN18,
      courses: {
        FGA0001: {
          since: DEC19,
          opened: ["02"],
          moved: { "01": "seg e qua 08:00–09:50" },
          gone: { "03": "ter e qui 10:00–11:50" },
        },
      },
    };
    expect(readBaselineChanges(valid, "2027.1")).toEqual(valid);
    for (const odd of [
      null,
      undefined,
      "bad",
      { ...valid, version: 2 },
      { ...valid, term: "2027.2" },
      { ...valid, courses: null },
    ]) {
      expect(readBaselineChanges(odd, "2027.1").courses).toEqual({});
    }
  });

  it("formats short Brazilian day from the unit date and derives section badges and lost saved sections", () => {
    expect(shortBrazilianDay("2026-12-19")).toBe("19/12");
    expect(shortBrazilianDay("2026-12-21")).toBe("21/12");
    expect(shortBrazilianDay("invalid")).toBe("");

    const changes = readBaselineChanges(
      {
        version: 1,
        term: "2027.1",
        at: JAN18,
        courses: {
          FGA0001: {
            since: DEC19,
            opened: ["02", "03"],
            placed: ["03"],
            moved: { "01": "seg e qua 08:00–09:50" },
            gone: { "04": "ter e qui 10:00–11:50" },
          },
          MAT0025: {
            since: DEC21,
            renamed: {
              "01": { was: "seg e qua 10:00–11:50", code: "MAT0099" },
            },
          },
        },
      },
      "2027.1",
    );

    expect(sectionBadgeFor(changes, "FGA0001", "02")).toEqual({
      kind: "opened",
      since: DEC19,
    });
    expect(sectionBadgeFor(changes, "FGA0001", "03")).toEqual({
      kind: "placed",
      since: DEC19,
    });
    expect(sectionBadgeFor(changes, "FGA0001", "01")).toEqual({
      kind: "moved",
      since: DEC19,
      was: "seg e qua 08:00–09:50",
    });
    expect(sectionBadgeFor(changes, "FGA0001", "99")).toBeNull();

    expect(courseHasChange(changes, "FGA0001", ["01", "02"])).toEqual({
      kind: "opened",
      since: DEC19,
    });
    expect(courseHasChange(changes, "FGA0001", ["03"])).toEqual({
      kind: "placed",
      since: DEC19,
    });
    expect(courseHasChange(changes, "FGA0001", ["01"])).toEqual({
      kind: "moved",
      since: DEC19,
    });
    expect(courseHasChange(changes, "FGA0001", ["99"])).toBeNull();

    expect(
      lostSavedIn(changes, ["FGA0001-04", "MAT0025-01", "FGA0001-02"]),
    ).toEqual([
      {
        course: "FGA0001",
        id: "04",
        since: DEC19,
        was: "ter e qui 10:00–11:50",
        now: { kind: "gone" },
      },
      {
        course: "MAT0025",
        id: "01",
        since: DEC21,
        was: "seg e qua 10:00–11:50",
        now: { kind: "renamed", code: "MAT0099" },
      },
    ]);
  });

  it("reconciles stale changes.json against newer term.json and newer changes.json against stale term.json", () => {
    const staleChanges = readBaselineChanges(
      {
        version: 1,
        term: "2027.1",
        at: JAN18,
        courses: {
          FGA0001: {
            since: DEC19,
            // 01 is back in offering -> must not stay gone; 02 is truly absent -> stays gone
            gone: {
              "01": "seg e qua 08:00–09:50",
              "02": "ter e qui 14:00–15:50",
            },
            // 03 moved back to its original time -> must be silenced; 04 still has different time -> stays
            moved: {
              "03": "seg e qua 08:00–09:50",
              "04": "seg e qua 08:00–09:50",
            },
            // 05 is not in offering (stale term.json or removed) -> silenced; 06 is in offering -> stays
            opened: ["05", "06"],
            placed: ["05", "06"],
            // 07 is back in offering -> silenced; 08 is in unplaced -> stays
            unplaced: {
              "07": "seg e qua 08:00–09:50",
              "08": "seg e qua 08:00–09:50",
            },
          },
          FGA0010: {
            since: DEC19,
            // old course still has section 01 in offering -> never renamed
            renamed: {
              "01": { was: "seg e qua 08:00–09:50", code: "FGA0020" },
              "03": { was: "seg e qua 08:00–09:50", code: "FGA0020" },
            },
          },
          FGA0011: {
            since: DEC19,
            // old course left the offering whole
            renamed: {
              // target missing -> silenced
              "02": { was: "seg e qua 08:00–09:50", code: "FGA0099" },
              // target exists with the SAME time as `was` -> stays
              "03": { was: "seg e qua 08:00–09:50", code: "FGA0020" },
              // target exists with a DIFFERENT time than `was` -> silenced
              "04": { was: "seg e qua 08:00–09:50", code: "FGA0020" },
            },
          },
        },
      },
      "2027.1",
    );

    const { offering } = makeWorld(
      {
        FGA0001: {
          sections: {
            "01": "24M12",
            "03": "24M12",
            "04": "35N12",
            "06": "46T23",
            "07": "24M12",
            "08": "",
          },
        },
        FGA0010: { sections: { "01": "24M12" } },
        FGA0020: {
          sections: { "01": "24M12", "03": "24M12", "04": "35T23" },
        },
      },
      JAN18,
    );

    const reconciled = reconcileBaselineChanges(staleChanges, offering);
    expect(reconciled.courses.FGA0001).toEqual({
      since: DEC19,
      opened: ["06"],
      placed: ["06"],
      moved: { "04": "seg e qua 08:00–09:50" },
      gone: { "02": "ter e qui 14:00–15:50" },
      unplaced: { "08": "seg e qua 08:00–09:50" },
    });
    expect(reconciled.courses.FGA0010).toBeUndefined();
    expect(reconciled.courses.FGA0011).toEqual({
      since: DEC19,
      renamed: {
        "03": { was: "seg e qua 08:00–09:50", code: "FGA0020" },
      },
    });
  });
});
