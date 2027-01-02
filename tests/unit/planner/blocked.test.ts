import { describe, expect, it } from "vitest";
import { travelMinutes } from "../../../src/adapters/unb/campus";
import {
  meetingsOf,
  parseMeetingTimes,
} from "../../../src/adapters/unb/meeting-time";
import { NO_CONTEXT } from "../../../src/criteria/criteria";
import type { Candidate } from "../../../src/engine/generate";
import { EMPTY_WEEK } from "../../../src/engine/week-mask";
import {
  conflictOf,
  hoursToFree,
  inSearch,
  withoutBlocked,
} from "../../../src/planner/blocked";
import { type PlanRequest, plan } from "../../../src/planner/plan";
import { weightsFromPoints } from "../../../src/scoring/weights";
import { describeTimes } from "../../../src/text/format";

function course(
  code: string,
  times: readonly string[],
  extra: Partial<Candidate> = {},
): Candidate {
  return {
    code,
    credits: 4,
    sections: times.map((text, i) => ({
      course: code,
      id: `0${i + 1}`,
      campus: "gama",
      professors: [],
      room: null,
      seats: null,
      ...parseMeetingTimes(text),
    })),
    ...extra,
  };
}
const at = (times: string) => parseMeetingTimes(times).week;
const ids = (candidates: readonly Candidate[]) =>
  candidates.flatMap(({ code, sections }) =>
    sections.map(({ id }) => `${code}-${id}`),
  );

/** The search as the screen asks for it: without the Sections in the hours marked "Não posso". */
function search(
  candidates: readonly Candidate[],
  times: string,
  {
    required = candidates.map(({ code }) => code),
    pinned = {},
    credits = { min: 1, max: 32 },
  }: {
    required?: readonly string[];
    pinned?: Record<string, string>;
    credits?: PlanRequest["credits"];
  } = {},
  outOfTime?: () => boolean,
) {
  const week = times ? at(times) : EMPTY_WEEK;
  return plan(
    {
      candidates: inSearch(candidates, week, pinned),
      credits,
      required,
      keep: 5,
      weights: weightsFromPoints({}),
      context: NO_CONTEXT,
      blocked: { week, candidates, pinned },
    },
    travelMinutes,
    outOfTime,
  );
}
const hours = (week: Parameters<typeof meetingsOf>[0]) =>
  describeTimes({ meetings: meetingsOf(week) });
const freed = ({ freeing }: ReturnType<typeof plan>) =>
  freeing?.releases.map(({ week, found }) => `${hours(week)} (${found})`);

describe("the sections out of the hours the student cannot be in", () => {
  const list = [
    course("AAA0001", ["24M12", "35M12"]),
    course("BBB0001", ["6T23", "2M2"]),
  ];

  it("leaves the search as it was when nothing is marked", () => {
    expect(withoutBlocked(list, EMPTY_WEEK, {})).toBe(list);
  });
  it("takes out each section with a class there, even when only a part of it is", () => {
    expect(ids(withoutBlocked(list, at("2M2"), {}))).toEqual([
      "AAA0001-02",
      "BBB0001-01",
    ]);
  });
  it("keeps the course on the list when it has no section left", () => {
    const left = withoutBlocked(list, at("2M2 3M1"), {});
    expect(left.map(({ code }) => code)).toEqual(["AAA0001", "BBB0001"]);
    expect(left[0].sections).toEqual([]);
  });
  it("never takes out the section the student pinned", () => {
    const pinned = { AAA0001: "01" };
    expect(ids(withoutBlocked(list, at("2M12 3M12"), pinned))).toEqual([
      "AAA0001-01",
      "BBB0001-01",
    ]);
  });
  it("tells the hours of a week that fall on the marked ones", () => {
    const picks = [list[0].sections[0], list[1].sections[0]];
    expect(hours(conflictOf(picks, at("2M23 6T3")))).toBe(
      "seg 08:55–09:50, sex 14:55–15:50",
    );
    expect(conflictOf(picks, at("7M1"))).toEqual(EMPTY_WEEK);
  });
});

describe("the full sections and the hours marked", () => {
  const seated = (code: string, times: readonly [string, "free" | "full"][]) =>
    course(
      code,
      times.map(([text]) => text),
    ).sections.map((section, i) => ({
      ...section,
      seats: { offered: 40, taken: times[i][1] === "full" ? 40 : 10 },
    }));
  const maths = {
    ...course("AAA0001", []),
    sections: seated("AAA0001", [
      ["2M12", "free"],
      ["3M12", "full"],
    ]),
  };

  it("tries a full section only when it is what the hours leave", () => {
    expect(ids(inSearch([maths], EMPTY_WEEK, {}))).toEqual(["AAA0001-01"]);
    expect(ids(inSearch([maths], at("2M1"), {}))).toEqual(["AAA0001-02"]);
    expect(ids(inSearch([maths], at("23M1"), {}))).toEqual([]);
  });
  it("keeps a full section when freeing Wednesday leaves Monday blocked", () => {
    const list = [maths, course("BBB0001", ["2M2 3M12", "2M2 4M12"])];
    expect(search(list, "2M1").found).toBe(1);
    const answer = search(list, "2M1 4M1");
    expect(freed(answer)).toEqual(["qua 08:00–08:55 (1)"]);
    expect(answer.freeing!.searched).toBe(true);
  });

  it("rejects a full section displaced by a free one even without time to count", () => {
    const list = [maths, course("BBB0001", ["2M1", "3M1 4M1"])];
    const answer = search(list, "2M1 4M1", {}, () => true);
    expect(answer.freeing!.releases).toEqual([
      { week: at("24M1"), found: 1, complete: false },
    ]);
  });

  it("offers each release once when optional courses reach the minimum", () => {
    const list = [
      maths,
      course("BBB0001", ["4M1"]),
      course("CCC0001", ["5M1"]),
    ];
    const answer = search(list, "23M1", {
      required: ["AAA0001"],
      credits: { min: 8, max: 32 },
    });
    expect(freed(answer)).toEqual([
      "seg 08:00–08:55 (3)",
      "ter 08:00–08:55 (3)",
    ]);
  });

  it("never promises a partial count below the credit minimum", () => {
    const answer = search(
      [maths],
      "23M1",
      { credits: { min: 8, max: 32 } },
      () => true,
    );
    expect(answer.freeing!.releases).toEqual([]);
  });

  it("also offers the full section when no course is required", () => {
    expect(freed(search([maths], "23M1", { required: [] }))).toEqual([
      "seg 08:00–08:55 (1)",
      "ter 08:00–08:55 (1)",
    ]);
  });

  it("counts what the search will find once the hour is free", () => {
    const other = course("BBB0001", ["3M12", "4M12"]);
    const week = at("2M1 4M1");
    const candidates = [maths, other];
    const answer = plan(
      {
        candidates: inSearch(candidates, week, {}),
        credits: { min: 1, max: 32 },
        required: ["AAA0001", "BBB0001"],
        keep: 5,
        weights: weightsFromPoints({}),
        context: NO_CONTEXT,
        blocked: { week, candidates, pinned: {} },
      },
      travelMinutes,
    );
    // The free section on Monday leaves the full one out of the search again.
    expect(freed(answer)).toEqual([
      "seg 08:00–08:55 (1)",
      "qua 08:00–08:55 (1)",
    ]);
  });
});

describe("the search with the marks", () => {
  const list = [
    course("AAA0001", ["24M12", "35M12"]),
    course("BBB0001", ["6T23", "24T23"]),
  ];

  it("builds no schedule with a class in those hours", () => {
    expect(search(list, "").found).toBe(4);
    const answer = search(list, "2M1");
    expect(answer.found).toBe(2);
    expect(
      answer.schedules.every(({ picks }) =>
        picks.every(({ week }) => (week[0] & 1) === 0),
      ),
    ).toBe(true);
    expect(answer.freeing).toBeUndefined();
  });
  it("says which required course has no section left and each hour to free", () => {
    const answer = search(list, "2M12 35M1 7M1");
    expect(answer.found).toBe(0);
    // Saturday is marked too, but freeing it would change nothing.
    expect(freed(answer)).toEqual([
      "seg 08:00–09:50 (2)",
      "ter e qui 08:00–08:55 (2)",
    ]);
    expect(answer.freeing!.searched).toBe(true);
    expect(
      answer.freeing!.lost.map(({ course, weeks }) => [
        course,
        weeks.map(hours),
      ]),
    ).toEqual([["AAA0001", ["seg 08:00–09:50", "ter e qui 08:00–08:55"]]]);
  });
  it("finds the hour to free when each course still has a section, but not together", () => {
    const answer = search(
      [course("AAA0001", ["24M12", "35M12"]), course("BBB0001", ["35M12"])],
      "2M1",
    );
    expect(answer.found).toBe(0);
    expect(freed(answer)).toEqual(["seg 08:00–08:55 (1)"]);
    expect(answer.freeing!.lost).toEqual([]);
  });
  it("asks for the hours of two courses together when one is not enough", () => {
    const answer = search(
      [course("AAA0001", ["2M12"]), course("BBB0001", ["3T23"])],
      "2M12 3T2",
    );
    expect(freed(answer)).toEqual(["seg 08:00–09:50, ter 14:00–14:55 (1)"]);
    expect(answer.freeing!.lost.map(({ course }) => course)).toEqual([
      "AAA0001",
      "BBB0001",
    ]);
  });
  it("does not promise that freeing is enough when something else stands in the way", () => {
    const answer = search(
      [
        course("AAA0001", ["2M12"]),
        course("BBB0001", ["3T23"]),
        course("CCC0001", ["3T23"]),
      ],
      "2M12",
    );
    expect(answer.freeing).toEqual({
      releases: [],
      searched: true,
      more: false,
      lost: [{ course: "AAA0001", weeks: [at("2M12")] }],
    });
  });
  it("does not blame the mark for a course that nobody offers there", () => {
    const answer = search([course("AAA0001", ["2M12"])], "2M1", {
      required: ["AAA0001", "ZZZ0001"],
    });
    expect(answer.freeing!.releases).toEqual([]);
    expect(answer.freeing!.lost.map(({ course }) => course)).toEqual([
      "AAA0001",
    ]);
  });
  it("counts the equivalent as a way to take the course", () => {
    const list = [
      course("AAA0001", ["2M12"], { fulfils: ["AAA0001"] }),
      course("EEE0001", ["3M12"], { fulfils: ["AAA0001"] }),
    ];
    const required = ["AAA0001"];
    expect(search(list, "2M1", { required }).found).toBe(1);
    const answer = search(list, "2M1 3M12", { required });
    expect(freed(answer)).toEqual([
      "seg 08:00–08:55 (1)",
      "ter 08:00–09:50 (1)",
    ]);
  });
  it("offers any hour with a class when no course is required", () => {
    const answer = search(list, "24M12 35M12 6T23 24T23", { required: [] });
    expect(freed(answer)).toEqual([
      "sex 14:00–15:50 (1)",
      "seg e qua 08:00–09:50 (1)",
      "ter e qui 08:00–09:50 (1)",
      "seg e qua 14:00–15:50 (1)",
    ]);
    expect(answer.freeing!.lost).toEqual([]);
  });
  it("shows six ways at most, the ones with fewer hours first", () => {
    const answer = search(
      [
        course("AAA0001", [
          "24M12",
          "2T23",
          "3T23",
          "4T23",
          "5T23",
          "6T23",
          "7M12",
          "7M34",
        ]),
      ],
      "24M12 23456T23 7M1234",
    );
    expect(freed(answer)).toHaveLength(6);
    expect(answer.freeing!.more).toBe(true);
    expect(freed(answer)).not.toContain("seg e qua 08:00–09:50 (1)");
  });
  it("says there are no others when the six are all of them", () => {
    const days = ["2M1", "3M1", "4M1", "5M1", "6M1", "7M1"];
    const answer = search([course("AAA0001", days)], "234567M1");
    expect(freed(answer)).toHaveLength(6);
    expect(answer.freeing!.more).toBe(false);
  });
  it("puts first, among the ones with as many hours, the one that gives more schedules", () => {
    const answer = search(
      [course("AAA0001", ["2M1", "3M1", "3M1", "3M1"])],
      "23M1",
    );
    expect(freed(answer)).toEqual([
      "ter 08:00–08:55 (3)",
      "seg 08:00–08:55 (1)",
    ]);
  });
  it("offers nothing when freeing the hour still gives no schedule", () => {
    const credits = { min: 12, max: 32 };
    const answer = search([course("AAA0001", ["2M1"])], "2M1", { credits });
    expect(answer.freeing!.releases).toEqual([]);
    expect(answer.freeing!.lost).toEqual([
      { course: "AAA0001", weeks: [at("2M1")] },
    ]);
  });
  it("stops a long count, and says at least", () => {
    const hours = ["M1", "M2", "M3", "M4", "T2", "T3", "T4"];
    const optional = [3, 4, 5, 6, 7, 2].map((day, i) =>
      course(
        `BBB000${i}`,
        hours.map((hour) => `${day}${hour}`),
      ),
    );
    const answer = search([course("AAA0001", ["2M1"]), ...optional], "2M1", {
      required: ["AAA0001"],
    });
    const [release] = answer.freeing!.releases;
    expect(release).toMatchObject({ week: at("2M1"), complete: false });
    expect(release.found).toBeGreaterThan(1000);
  });
  it("keeps a pinned section in, and never asks to free its hour", () => {
    const pinned = { AAA0001: "01" };
    const [first] = list;
    const alone = [{ ...first, sections: [first.sections[0]] }, list[1]];
    expect(search(alone, "2M12", { pinned }).found).toBe(2);
    const stuck = search(alone, "2M12 6T2 24T2", { pinned });
    expect(freed(stuck)).toEqual([
      "sex 14:00–14:55 (1)",
      "seg e qua 14:00–14:55 (1)",
    ]);
  });
  describe("when the time ends", () => {
    /** One hour a day for many courses: enough combinations for the search to look at the clock. */
    const many = (courses: number, hours = "1") =>
      Array.from({ length: courses }, (_, i) =>
        course(
          `AAA000${i}`,
          [2, 3, 4, 5, 6, 7].flatMap((day) =>
            [...hours].map((hour) => `${day}M${hour}`),
          ),
        ),
      );
    const noTime = () => true;

    it("claims nothing before the search itself is over", () => {
      const credits = { min: 1, max: 28 };
      const answer = search(many(8, "12"), "7M1", { credits }, noTime);
      expect(answer).toMatchObject({ found: 0, complete: false });
      expect(answer.freeing).toBeUndefined();
    });
    it("shows only the hours that were proved, and says there may be others", () => {
      const weekdays = [2, 3, 4, 5, 6].flatMap((day) => [
        `${day}M1`,
        `${day}M2`,
      ]);
      // One Schedule shows up at once. The other ways to place the free ones take all the time.
      const answer = search(
        [
          course("AAA0001", ["7M1", "7M3"]),
          ...[2, 3, 4, 5, 6, 7].map((n) => course(`AAA000${n}`, weekdays)),
          course("AAA0008", ["7M2"]),
        ],
        "7M123",
        {},
        noTime,
      );
      expect(answer.complete).toBe(true);
      expect(answer.freeing).toMatchObject({
        releases: [{ week: at("7M12"), found: 1, complete: false }],
        searched: false,
        more: false,
      });
    });
    it("says at least one when there was no time to count", () => {
      const answer = search([course("AAA0001", ["2M12"])], "2M1", {}, noTime);
      expect(answer.freeing!.releases).toEqual([
        { week: at("2M1"), found: 1, complete: false },
      ]);
      expect(answer.freeing!.searched).toBe(true);
    });
  });
  it("says nothing of hours to free when nothing is marked", () => {
    const stuck = [course("AAA0001", ["2M12"]), course("BBB0001", ["2M12"])];
    const request: PlanRequest = {
      candidates: stuck,
      credits: { min: 1, max: 32 },
      required: ["AAA0001", "BBB0001"],
      keep: 5,
      weights: weightsFromPoints({}),
      context: NO_CONTEXT,
      blocked: null,
    };
    expect(plan(request, travelMinutes).freeing).toBeUndefined();
  });
});

describe("the hours to free for these schedules to fit", () => {
  const [a, b, c] = ["24M12", "3M1", "2M1 3M1"].map(
    (times) => course("AAA0001", [times]).sections,
  );
  const marked = at("23M12");

  it("are the smallest sets, the fewest hours first", () => {
    expect(hoursToFree([c, a, b], marked, {}).map(hours)).toEqual([
      "ter 08:00–08:55",
      "seg 08:00–09:50",
    ]);
  });
  it("do not count a schedule that already fits, nor a pinned section", () => {
    const free = course("AAA0001", ["6M1"]).sections;
    expect(hoursToFree([free], marked, {})).toEqual([]);
    expect(hoursToFree([a], marked, { AAA0001: "01" })).toEqual([]);
  });
  it("are six at most", () => {
    const week = at("234567M12");
    const each = ["2M1", "3M1", "4M1", "5M1", "6M1", "7M1", "2M2"].map(
      (times) => course("AAA0001", [times]).sections,
    );
    expect(hoursToFree(each, week, {})).toHaveLength(6);
  });
});
