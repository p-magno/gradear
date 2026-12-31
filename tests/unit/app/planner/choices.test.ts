import { describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../../../src/adapters/unb/meeting-time";
import {
  type Choices,
  NO_CHOICES,
  fromHash,
  toHash,
} from "../../../../src/app/planner/choices";

const choices: Choices = {
  panel: "schedules",
  selected: "FGA0146-02+MAT0026-14",
  wanted: [
    { code: "FGA0146", required: true },
    { code: "MAT0026", required: false },
  ],
  avoid: parseMeetingTimes("2M12 7N4").week,
  tiers: { ...NO_CHOICES.tiers, noWeekend: "off", seatsLeft: "A" },
  shift: "morning",
  pinned: { FGA0146: "02" },
  favourites: ["FGA0146-02+MAT0026-14", "FGA0146-01"],
  professors: { FGA0146: { "OTTO BRAGA": "avoid" } },

  campuses: ["gama", "darcy-ribeiro"],
  alternatives: ["CIC0094"],
  curriculum: "6360/2",
};

describe("the address of a set of choices", () => {
  it("brings every choice back", () => {
    expect(fromHash(toHash(choices))).toEqual(choices);
  });
  it("is empty when nothing was chosen", () => {
    expect(toHash(NO_CHOICES)).toBe("");
    expect(fromHash("")).toEqual(NO_CHOICES);
  });
  it("only names the priorities that changed", () => {
    expect(toHash(choices)).toContain("noWeekend.off");
    expect(toHash(choices)).not.toContain("freeLunch");
  });
  it("ignores what it does not understand, since anyone can edit an address", () => {
    expect(
      fromHash(
        "#d=FGA0146,<script>,&p=noWeekend.Z_hacked.S_freeLunch.off&t=midnight&e=zz.1&f=&x=1",
      ),
    ).toEqual({
      ...NO_CHOICES,
      wanted: [{ code: "FGA0146", required: true }],
      tiers: { ...NO_CHOICES.tiers, freeLunch: "off" },
    });
  });
  it("validates panel names and every section in the open schedule", () => {
    expect(toHash(choices)).toContain("&s=grades&a=FGA0146-02.MAT0026-14");
    expect(fromHash("#s=comparar&a=FGA0146-02")).toMatchObject({
      panel: "compare",
      selected: "FGA0146-02",
    });
    for (const key of [
      "",
      "FGA0146",
      "FGA0146-01.bad",
      "FGA0146-01.",
      "<script>",
      "FGA0146-01=bad",
    ]) {
      expect(fromHash("#s=unknown&a=" + key)).toEqual(NO_CHOICES);
    }
  });
  it("names the campuses once they were decided, Gama alone too", () => {
    expect(toHash(NO_CHOICES)).not.toContain("c=");
    expect(toHash({ ...NO_CHOICES, campuses: ["gama"] })).toBe("#c=gama");
    expect(toHash({ ...NO_CHOICES, campuses: ["gama", "ceilandia"] })).toBe(
      "#c=gama.ceilandia",
    );
    expect(toHash({ ...NO_CHOICES, campuses: ["darcy-ribeiro"] })).toBe(
      "#c=darcy-ribeiro",
    );
  });
  it("reads an address with no campus as one where nobody decided it", () => {
    expect(fromHash("#d=FGA0146&s=grades").campuses).toEqual([]);
  });
  it("reads campuses in a fixed order, without repeats or invented ones", () => {
    expect(fromHash("#c=ceilandia.gama.gama.mars.unknown").campuses).toEqual([
      "gama",
      "ceilandia",
    ]);
    expect(fromHash("#c=mars").campuses).toEqual([]);
  });
  it("keeps a repeated course only once", () => {
    expect(fromHash("#d=FGA0146,FGA0146~").wanted).toEqual([
      { code: "FGA0146", required: true },
    ]);
  });
});

describe("the accepted alternatives in the address", () => {
  const withAlternatives: Choices = {
    ...NO_CHOICES,
    alternatives: ["CIC0094", "EST0023"],
  };
  it("brings them back, in a short parameter", () => {
    expect(toHash(withAlternatives)).toBe("#q=CIC0094,EST0023");
    expect(fromHash("#q=CIC0094,EST0023")).toEqual(withAlternatives);
  });
  it("is not written when nothing was accepted, and old addresses stay valid", () => {
    expect(toHash(NO_CHOICES)).not.toContain("q=");
    expect(fromHash("#d=FGA0146&c=gama").alternatives).toEqual([]);
  });
  it("keeps only valid codes, once each", () => {
    expect(
      fromHash("#q=CIC0094,<b>,cic0094,CIC0094,,EST0023~,X").alternatives,
    ).toEqual(["CIC0094"]);
  });
});

describe("the curriculum picked by hand in the address", () => {
  it("is written in a short parameter, with a dash where the code has a slash", () => {
    expect(toHash({ ...NO_CHOICES, curriculum: "6360/2" })).toBe("#m=6360-2");
    expect(fromHash("#m=6360-2").curriculum).toBe("6360/2");
  });
  it("is not written when none was picked, and old addresses stay valid", () => {
    expect(toHash(NO_CHOICES)).not.toContain("m=");
    expect(fromHash("#d=FGA0146&c=gama").curriculum).toBeNull();
  });
  it.each(["", "6360", "6360-", "-2", "<b>-1", "abc-1", "6360-2-3", "12-3"])(
    "leaves out %j, since anyone can edit an address",
    (value) => {
      expect(fromHash(`#m=${value}`).curriculum).toBeNull();
    },
  );
  it.each(["direito-bacharelado-2019.2", "3417-antiga-2-2019.2"])(
    "is written as it is when the version has no number: %s",
    (curriculum) => {
      const hash = toHash({ ...NO_CHOICES, curriculum });
      expect(hash).toBe(`#m=${curriculum}`);
      expect(fromHash(hash).curriculum).toBe(curriculum);
    },
  );
  it.each([
    "direito",
    "direito-bacharelado",
    "direito-bacharelado-2019",
    "direito-bacharelado-2019.",
    "direito-bacharelado-2019.2x",
    "Direito-bacharelado-2019.2",
    "direito bacharelado-2019.2",
    "<b>-2019.2",
    "-2019.2",
    "6360-2019.2",
    "3417-antiga--2-2019.2",
    `${"a".repeat(121)}-2019.2`,
    `${"a-".repeat(5000)}2019.2`,
  ])("leaves out the malformed %.40j too", (value) => {
    expect(fromHash(`#m=${encodeURIComponent(value)}&c=gama`)).toEqual({
      ...NO_CHOICES,
      campuses: ["gama"],
    });
  });
  it("has its own panel", () => {
    expect(toHash({ ...NO_CHOICES, panel: "degree" })).toBe("#s=curso");
    expect(fromHash("#s=curso").panel).toBe("degree");
  });

  it("opens an address with the old choice by rating, without it", () => {
    const read = fromHash("#d=FGA0146&n=FGA0146-80");
    expect(read.wanted).toEqual([{ code: "FGA0146", required: true }]);
    expect(toHash(read)).toBe("#d=FGA0146");
  });

  it("has a panel for the professors", () => {
    expect(toHash({ ...NO_CHOICES, panel: "professors" })).toBe("#s=docentes");
    expect(fromHash("#s=docentes").panel).toBe("professors");
  });

  it("carries who the student wants and avoids, with accents and hyphens", () => {
    const professors = {
      MAT0025: { "INÊS D'ÁVILA": "avoid", "ANA-LIA SÁ": "want" },
      FGA0146: { "OTTO BRAGA": "want" },
    } as const;
    const hash = toHash({ ...NO_CHOICES, professors });
    expect(hash).toMatch(/^#o=MAT0025-e-/);
    expect(hash).toContain("FGA0146-q-OTTO+BRAGA");
    expect(fromHash(hash).professors).toEqual(professors);
  });

  it("leaves out a professor written wrong", () => {
    expect(
      fromHash(
        "#o=junk,MAT0025-x-ANA,MAT0025-q-,MAT0025-e-<b>x</b>,MAT0025-e-BIA",
      ).professors,
    ).toEqual({ MAT0025: { BIA: "avoid" } });
  });
});

describe("a shared address with more than one of each thing", () => {
  it("brings back several pinned Sections and grouped alternatives", () => {
    const many: Choices = {
      ...NO_CHOICES,
      pinned: { FGA0146: "02", MAT0026: "14" },
      alternatives: ["CIC0094+CIC0095", "EST0023"],
    };
    expect(fromHash(toHash(many))).toStrictEqual({
      ...fromHash(""),
      ...many,
    });
  });
  it("leaves out a group of alternatives with a code nobody can read", () => {
    expect(fromHash("#q=CIC0094.bad,EST0023").alternatives).toEqual([
      "EST0023",
    ]);
  });
  it("leaves out pinned Sections and favourites written wrong", () => {
    const read = fromHash("#f=junk&g=junk");
    expect(read.pinned).toStrictEqual({});
    expect(read.favourites).toStrictEqual([]);
  });
});
