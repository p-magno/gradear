import { describe, expect, it } from "vitest";
import { travelMinutes } from "../../../src/adapters/unb/campus";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";
import { NO_CONTEXT } from "../../../src/criteria/criteria";
import type { Section } from "../../../src/engine/section";
import { backupsFor } from "../../../src/planner/backups";
import { type PlanRequest, plan } from "../../../src/planner/plan";
import {
  type ProfessorChoices,
  avoidedIn,
  marked,
  sectionsByChoice,
  withoutCourses,
} from "../../../src/planner/professors";
import { weightsFromTiers } from "../../../src/scoring/weights";

const section = (
  course: string,
  id: string,
  time: string,
  ...professors: string[]
): Section => ({
  course,
  id,
  campus: "gama",
  room: null,
  seats: null,
  professors,
  ...parseMeetingTimes(time),
});
const course = (code: string, ...sections: Section[]) => ({
  code,
  credits: 4,
  sections,
});
const search = (
  candidates: PlanRequest["candidates"],
  choices: ProfessorChoices,
  required: string[],
  keep = 20,
) => {
  const request: PlanRequest = {
    candidates,
    credits: { min: 1, max: 32 },
    required,
    keep,
    weights: weightsFromTiers({ noWeekend: "A" }),
    context: NO_CONTEXT,
    ...sectionsByChoice(candidates, choices),
  };
  return { request, ...plan(request, travelMinutes) };
};
const idsOf = (schedules: readonly { picks: readonly Section[] }[]) =>
  schedules.map(({ picks }) => picks.map((s) => s.course + s.id).join("+"));

describe("the professors the student wants and avoids", () => {
  const maths = course(
    "MAT0025",
    section("MAT0025", "01", "24M12", "ANA"),
    // On a Saturday: it loses every point of the only criterion.
    section("MAT0025", "02", "7M12", "BIA"),
    section("MAT0025", "03", "35M12"),
  );

  it("names the sections of each, for that course only", () => {
    const other = course("FGA0001", section("FGA0001", "01", "6M12", "ANA"));
    expect(
      sectionsByChoice([maths, other], {
        MAT0025: { ANA: "avoid", BIA: "want" },
      }),
    ).toEqual({ preferred: ["MAT0025-02"], avoided: ["MAT0025-01"] });
    expect(sectionsByChoice([maths], {})).toEqual({
      preferred: [],
      avoided: [],
    });
  });

  it("counts a section shared with someone avoided as avoided", () => {
    const shared = section("MAT0025", "04", "6M12", "BIA", "ANA");
    const { preferred, avoided } = sectionsByChoice(
      [course("MAT0025", shared)],
      { MAT0025: { ANA: "avoid", BIA: "want" } },
    );
    expect(avoided).toEqual(["MAT0025-04"]);
    expect(preferred).toEqual([]);
  });

  it("leaves the avoided last, even when they score more, and cuts nothing", () => {
    const { schedules, found } = search(
      [maths],
      { MAT0025: { ANA: "avoid" } },
      ["MAT0025"],
    );
    expect(found).toBe(3);
    expect(idsOf(schedules)).toEqual(["MAT002503", "MAT002502", "MAT002501"]);
    expect(schedules.map(({ score }) => score)).toEqual([100, 0, 100]);
  });

  it("puts one avoided professor after any number of wanted ones", () => {
    const physics = course(
      "FGA0001",
      section("FGA0001", "01", "6M12", "CAIO"),
      section("FGA0001", "02", "6T12", "DORA"),
    );
    const { schedules } = search(
      [maths, physics],
      {
        MAT0025: { ANA: "want", BIA: "avoid" },
        FGA0001: { CAIO: "want" },
      },
      ["MAT0025", "FGA0001"],
    );
    expect(idsOf(schedules)[0]).toBe("MAT002501+FGA000101");
    expect(idsOf(schedules).slice(-2).sort()).toEqual([
      "MAT002502+FGA000101",
      "MAT002502+FGA000102",
    ]);
  });

  it("still shows the schedules when everyone is avoided", () => {
    const all = course("MAT0025", ...maths.sections.slice(0, 2));
    const { schedules } = search(
      [all],
      { MAT0025: { ANA: "avoid", BIA: "avoid" } },
      ["MAT0025"],
    );
    expect(idsOf(schedules)).toEqual(["MAT002501", "MAT002502"]);
  });

  it("keeps a schedule without the avoided when few are kept", () => {
    const { schedules } = search([maths], { MAT0025: { ANA: "avoid" } }, [], 1);
    expect(idsOf(schedules)).toEqual(["MAT002503"]);
  });

  it("does not let someone avoided stand for the sections at the same times", () => {
    const twins = course(
      "MAT0025",
      section("MAT0025", "01", "24M12", "ANA"),
      section("MAT0025", "02", "24M12", "BIA"),
    );
    const { schedules, found } = search(
      [twins],
      { MAT0025: { ANA: "avoid" } },
      ["MAT0025"],
    );
    expect(found).toBe(2);
    expect(idsOf(schedules)).toEqual(["MAT002502"]);
  });

  it("offers someone avoided as plan B only when there is no other", () => {
    const { request } = search([maths], { MAT0025: { ANA: "avoid" } }, []);
    const [open] = backupsFor([maths.sections[2]], request, travelMinutes);
    expect(open.backup?.id).toBe("02");
    const [last] = backupsFor(
      [maths.sections[2]],
      { ...request, candidates: [course("MAT0025", maths.sections[0])] },
      travelMinutes,
    );
    expect(last.backup?.id).toBe("01");
  });

  it("tells who is avoided in a week, once each", () => {
    const picks = [maths.sections[0], maths.sections[2]];
    expect(avoidedIn(picks, { MAT0025: { ANA: "avoid" } })).toEqual(["ANA"]);
    expect(avoidedIn(picks, { MAT0025: { ANA: "want" } })).toEqual([]);
    expect(avoidedIn(picks, { FGA0001: { ANA: "avoid" } })).toEqual([]);
  });

  it("lets go of a course that left the list, and of that one only", () => {
    const both = {
      MAT0025: { ANA: "avoid" },
      FGA0001: { ANA: "want" },
    } as const;
    expect(withoutCourses(both, ["MAT0025"])).toEqual({
      FGA0001: { ANA: "want" },
    });
    expect(withoutCourses(both, [])).toEqual(both);
  });

  it("marks one at a time, and forgets the course with nobody left", () => {
    const one = marked({}, "MAT0025", "ANA", "avoid");
    const two = marked(one, "MAT0025", "BIA", "want");
    expect(two).toEqual({ MAT0025: { ANA: "avoid", BIA: "want" } });
    expect(marked(two, "MAT0025", "ANA", "want")).toEqual({
      MAT0025: { ANA: "want", BIA: "want" },
    });
    const three = marked(two, "FGA0001", "ANA", "want");
    expect(
      marked(marked(three, "MAT0025", "ANA", null), "MAT0025", "BIA", null),
    ).toEqual({ FGA0001: { ANA: "want" } });
  });
});
