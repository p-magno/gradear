import { describe, expect, it } from "vitest";
import { travelMinutes } from "../../../src/adapters/unb/campus";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";
import { readOffering } from "../../../src/adapters/unb/offering";
import { NO_CONTEXT } from "../../../src/criteria/criteria";
import type { Candidate } from "../../../src/engine/generate";
import { type PlanRequest, plan } from "../../../src/planner/plan";
import { type Clash, clashGroups } from "../../../src/planner/way-out";
import { weightsFromPoints } from "../../../src/scoring/weights";
import { describeTimes } from "../../../src/text/format";
import { FIVE_CODES, FIVE_REQUIRED } from "../../fixtures/five-required";

/** "24M12" or, on another campus, "24M12@darcy-ribeiro". */
function course(
  code: string,
  times: readonly string[],
  extra: Partial<Candidate> = {},
): Candidate {
  return {
    code,
    credits: 4,
    sections: times.map((text, i) => {
      const [meetingTimes, campus = "gama"] = text.split("@");
      return {
        course: code,
        id: String(i),
        campus,
        professors: [],
        room: null,
        seats: null,
        ...parseMeetingTimes(meetingTimes),
      };
    }),
    ...extra,
  };
}

function asking(
  candidates: readonly Candidate[],
  required = candidates.map(({ code }) => code),
): PlanRequest {
  return {
    candidates,
    credits: { min: 1, max: 32 },
    required,
    keep: 5,
    weights: weightsFromPoints({}),
    context: NO_CONTEXT,
  };
}
const planOf = (request: PlanRequest, outOfTime?: () => boolean) =>
  plan(request, travelMinutes, outOfTime);

const gone = ({ drops }: ReturnType<typeof plan>) =>
  drops.map(({ courses }) => courses.join("+"));
const told = (clash: Clash) =>
  `${clash.courses.join("x")} ${describeTimes(clash)}${clash.trip ? " trip" : ""}`;

describe("the way out when nothing fits", () => {
  it("lets two courses go when three have their only section at the same time", () => {
    const { courses } = readOffering({
      schemaVersion: 1,
      university: "unb",
      term: "2027.1",
      collectedAt: "2026-12-21",
      courses: FIVE_REQUIRED,
    });
    const answer = planOf(asking(courses, FIVE_CODES));
    expect(answer.found).toBe(0);
    expect(answer.drops).toEqual([
      { courses: ["LIP0101", "LIP0135"], found: 11, complete: true },
      { courses: ["LIP0101", "LIP0133"], found: 11, complete: true },
      { courses: ["LIP0135", "LIP0133"], found: 11, complete: true },
    ]);
    expect(answer.deadEnd!.clashes.map(told)).toEqual([
      "LIP0101xLIP0135 seg e qua 16:00–17:50",
      "LIP0101xLIP0133 seg e qua 16:00–17:50",
      "LIP0135xLIP0133 seg e qua 16:00–17:50",
    ]);
    expect(answer.deadEnd).toMatchObject({
      tooManyCredits: false,
      together: false,
      searched: true,
      more: false,
    });
  });

  it("lets one of each pair go when two pairs clash apart from each other", () => {
    const answer = planOf(
      asking([
        course("A", ["2M12"]),
        course("B", ["2M12"]),
        course("C", ["3T23"]),
        course("D", ["3T3"]),
      ]),
    );
    expect(gone(answer)).toEqual(["A+C", "A+D", "B+C", "B+D"]);
    expect(answer.deadEnd!.clashes.map(told)).toEqual([
      "AxB seg 08:00–09:50",
      "CxD ter 14:55–15:50",
    ]);
  });

  it("says that only the whole set does not fit when every pair does", () => {
    const either = ["2M12", "3M12"];
    const answer = planOf(
      asking([course("A", either), course("B", either), course("C", either)]),
    );
    expect(answer.found).toBe(0);
    expect(gone(answer)).toEqual(["A", "B", "C"]);
    expect(answer.deadEnd).toEqual({
      clashes: [],
      tooManyCredits: false,
      together: true,
      searched: true,
      more: false,
    });
  });

  it("blames the credits, never the times, when only they are too many", () => {
    const heavy = { credits: 12 };
    const answer = planOf(
      asking([
        course("A", ["2M12"], heavy),
        course("B", ["3M12"], heavy),
        course("C", ["4M12"], heavy),
      ]),
    );
    expect(answer.deadEnd).toEqual({
      clashes: [],
      tooManyCredits: true,
      together: false,
      searched: true,
      more: false,
    });
    expect(gone(answer)).toEqual(["A", "B", "C"]);
  });

  it("tells the clash and the credits when both stand in the way", () => {
    const heavy = { credits: 12 };
    const answer = planOf(
      asking([
        course("A", ["2M12"], heavy),
        course("B", ["2M12"], heavy),
        course("C", ["4M12"], heavy),
      ]),
    );
    expect(answer.deadEnd).toMatchObject({
      tooManyCredits: true,
      together: false,
    });
    expect(answer.deadEnd!.clashes.map(told)).toEqual(["AxB seg 08:00–09:50"]);
    expect(gone(answer)).toEqual(["A", "B"]);
  });

  it("offers nothing when no course fits even alone", () => {
    const answer = planOf(asking([course("A", ["2M12"], { credits: 64 })]));
    expect(answer.drops).toEqual([]);
    expect(answer.deadEnd).toMatchObject({
      tooManyCredits: true,
      searched: true,
      more: false,
    });
  });

  it("gives six options at most, and says that there are others", () => {
    const either = ["2M12", "3M12"];
    const crowd = (size: number) =>
      planOf(
        asking(Array.from({ length: size }, (_, i) => course(`C${i}`, either))),
      );
    // Two of four go: six ways, all of them told.
    expect(crowd(4).drops).toHaveLength(6);
    expect(crowd(4).deadEnd).toMatchObject({ more: false, searched: true });
    // Three of five go: ten ways.
    expect(crowd(5).drops).toHaveLength(6);
    expect(crowd(5).deadEnd).toMatchObject({ more: true, searched: true });
  });

  it("tells a trip with no time from classes at the same time", () => {
    const answer = planOf(
      asking([
        course("A", ["2M34"]),
        course("B", ["2T1@darcy-ribeiro", "2M4@darcy-ribeiro"]),
        course("C", ["2T1@darcy-ribeiro"]),
      ]),
    );
    expect(answer.deadEnd!.clashes.map(told)).toEqual([
      "AxB seg 10:55–11:50 trip",
      "AxC  trip",
    ]);
  });

  it("does not call a clash what an alternative or another section solves", () => {
    const answer = planOf(
      asking(
        [
          course("A", ["2M12"]),
          course("B", ["2M12"]),
          course("B2", ["3M12"], { fulfils: ["B"] }),
          course("C", ["2M12", "3M12"]),
          course("D", ["2M12", "3M12"]),
        ],
        ["A", "B", "C", "D"],
      ),
    );
    expect(answer.found).toBe(0);
    expect(answer.deadEnd).toMatchObject({ clashes: [], together: true });
  });

  it("does not call a clash two courses that one candidate counts as", () => {
    const answer = planOf(
      asking(
        [
          course("A", ["2M12"]),
          course("B", ["2M12"]),
          course("AB", ["2M12"], { fulfils: ["A", "B"] }),
          course("C", ["2M12"]),
        ],
        ["A", "B", "C"],
      ),
    );
    expect(answer.deadEnd!.clashes.map(told)).toEqual([
      "AxC seg 08:00–09:50",
      "BxC seg 08:00–09:50",
    ]);
    expect(gone(answer)).toEqual(["C"]);
  });

  it("does not blame the times for a course with no section to choose", () => {
    const answer = planOf(asking([course("A", ["2M12"])], ["A", "GONE"]));
    expect(answer.drops).toEqual([
      { courses: ["GONE"], found: 1, complete: true },
    ]);
    expect(answer.deadEnd).toEqual({
      clashes: [],
      tooManyCredits: false,
      together: false,
      searched: true,
      more: false,
    });
  });

  it("has no dead end when something fits or the search was cut", () => {
    const fine = asking([course("A", ["2M12"]), course("B", ["3M12"])]);
    expect(planOf(fine)).not.toHaveProperty("deadEnd");
    const many = Array.from({ length: 14 }, (_, i) =>
      course(`C${i}`, [`${2 + (i % 5)}N${1 + (i % 4)}`], { credits: 1 }),
    );
    const cut = planOf(
      asking([...many, course("A", ["7M1"]), course("B", ["7M1"])], ["A", "B"]),
      () => true,
    );
    expect(cut).toMatchObject({ complete: false, found: 0, drops: [] });
    expect(cut).not.toHaveProperty("deadEnd");
  });

  describe("when the time ends", () => {
    const pairs = asking([
      course("A", ["2M12"]),
      course("B", ["2M12"]),
      course("C", ["3M12"]),
      course("D", ["3M12"]),
    ]);
    const after = (looks: number) => {
      let asked = 0;
      return () => (asked += 1) > looks;
    };

    it("claims nothing that was not proved", () => {
      const either = ["2M12", "3M12"];
      const set = asking([
        course("A", either),
        course("B", either),
        course("C", either),
      ]);
      expect(planOf(set, () => true)).toMatchObject({
        found: 0,
        complete: true,
        drops: [],
        deadEnd: { clashes: [], together: false, searched: false },
      });
    });
    it("keeps the options already found, which are true", () => {
      const seen = new Set<string>();
      for (let looks = 0; looks < 60; looks++) {
        const answer = planOf(pairs, after(looks));
        // Whatever the moment, no option but the right ones, and never "one is enough".
        for (const option of gone(answer)) {
          expect(["A+C", "A+D", "B+C", "B+D"]).toContain(option);
        }
        if (!answer.deadEnd!.searched) seen.add(String(answer.drops.length));
      }
      expect([...seen]).toEqual(expect.arrayContaining(["0", "1", "2", "3"]));
    });
    it("never says zero for an option that was proved", () => {
      const hours = [
        "M1",
        "M2",
        "M3",
        "M4",
        "M5",
        "T1",
        "T2",
        "T3",
        "T4",
        "N1",
      ];
      // The first schedule takes thousands of steps: only the last section of R2 goes with R6.
      const slow = asking([
        course("A", ["7M1"]),
        course("B", ["7M1"]),
        ...[2, 3, 4, 5].map((day) =>
          course(
            `R${day}`,
            hours.map((hour) => `${day}${hour}`),
          ),
        ),
        course("R6", ["2M12345 2T1234"]),
      ]);
      const seen = new Set<string>();
      for (let looks = 0; looks < 60; looks++) {
        for (const { found, complete } of planOf(slow, after(looks)).drops) {
          expect(found).toBeGreaterThan(0);
          seen.add(`${complete ? "" : "at least "}${found}`);
        }
      }
      // Counted to the end, cut in the middle, and not counted at all.
      expect([...seen]).toEqual(expect.arrayContaining(["1000", "at least 1"]));
    });
    it("gives a count as a minimum when it could not finish", () => {
      const open = Array.from({ length: 7 }, (_, i) =>
        course(
          `O${i}`,
          [1, 2, 3, 4].map((n) => `${2 + (i % 5)}${i < 5 ? "N" : "T"}${n}`),
          { credits: 1 },
        ),
      );
      const request = asking(
        [course("A", ["7M1"]), course("B", ["7M1"]), ...open],
        ["A", "B"],
      );
      const whole = planOf(request).drops[0];
      expect(whole.complete).toBe(true);
      expect(whole.found).toBeGreaterThan(5000);
      const cut = planOf(request, after(8)).drops[0];
      expect(cut.complete).toBe(false);
      expect(cut.found).toBeGreaterThan(0);
      expect(cut.found).toBeLessThan(whole.found);
    });
  });
});

describe("clashes told together", () => {
  const { meetings } = parseMeetingTimes("24T45");
  const other = parseMeetingTimes("3M12").meetings;
  const clash = (a: string, b: string, at = meetings, trip = false): Clash => ({
    courses: [a, b],
    meetings: at,
    trip,
  });
  const groups = (...clashes: Clash[]) =>
    clashGroups(clashes).map(({ courses }) => courses.join("+"));

  it("joins the courses that all clash with each other at the same time", () => {
    expect(groups(clash("A", "B"), clash("A", "C"), clash("B", "C"))).toEqual([
      "A+B+C",
    ]);
  });
  it("keeps apart two courses that only clash with a third", () => {
    expect(groups(clash("A", "B"), clash("A", "C"))).toEqual(["A+B", "A+C"]);
  });
  it("keeps apart clashes at other times or of another kind", () => {
    expect(
      groups(clash("A", "B"), clash("A", "C", other), clash("B", "C")),
    ).toEqual(["A+B", "A+C", "B+C"]);
    expect(
      groups(clash("A", "B"), clash("A", "C", meetings, true), clash("B", "C")),
    ).toEqual(["A+B", "A+C", "B+C"]);
  });
  it("says nothing when nothing clashes", () => {
    expect(clashGroups([])).toEqual([]);
  });
});
