import { describe, expect, it } from "vitest";
import { parseMeetingTimes } from "../../../src/adapters/unb/meeting-time";
import type { Section } from "../../../src/engine/section";
import {
  choicesOf,
  requiredAfter,
  restrict,
  splitCourses,
  timeLabel,
  weekEnd,
} from "../../../src/guide/path";

function section(course: string, id: string, times: string): Section {
  return {
    course,
    id,
    campus: "gama",
    professors: [],
    room: null,
    seats: null,
    ...parseMeetingTimes(times),
  };
}
const a1 = section("A", "01", "24M12");
const a2 = section("A", "02", "35M12");
const b1 = section("B", "01", "24T23");
const b2 = section("B", "02", "35T23");
const candidates = [
  { code: "A", credits: 4, sections: [a1, a2] },
  { code: "B", credits: 4, sections: [b1, b2] },
];

describe("restrict", () => {
  it("keeps only the sections of the answers and drops a course answered 'without'", () => {
    const out = restrict(candidates, [
      { course: "A", ids: ["01"] },
      { course: "B", ids: [] },
    ]);
    expect(out).toHaveLength(1);
    expect(out[0].sections).toEqual([a1]);
  });
});

describe("timeLabel", () => {
  it("says the days and the hour", () => {
    expect(timeLabel([a1])).toBe("seg e qua 8h");
    expect(timeLabel([b2])).toBe("ter e qui 14h");
  });
});

describe("choicesOf", () => {
  const options = (n: number) =>
    Array.from({ length: n }, (_, i) => ({
      sections: [a1],
      left: 10 - i,
    }));
  it("labels the options with letters", () => {
    const choices = choicesOf({ course: "A", options: options(2) });
    expect(choices.map((c) => c.letter)).toEqual(["A", "B"]);
  });
  it("shows four and joins nothing when there are four", () => {
    expect(choicesOf({ course: "A", options: options(4) })).toHaveLength(4);
  });
  it("keeps the letters for four options and joins the rest apart, without a letter", () => {
    const choices = choicesOf({ course: "A", options: options(6) });
    expect(choices.map((c) => c.letter)).toEqual(["A", "B", "C", "D", ""]);
    expect(choices[4].others).toBe(2);
    expect(choices[4].left).toBe(6 + 5);
  });
  it("keeps 'without' apart from the letters", () => {
    const choices = choicesOf({
      course: "A",
      options: [...options(2), { sections: [], left: 3 }],
    });
    expect(choices.filter((c) => c.without)).toHaveLength(1);
    expect(choices.find((c) => c.without)?.letter).toBe("");
  });
});

describe("requiredAfter", () => {
  it("makes a course required once a time was picked, and leaves the others alone", () => {
    expect(
      requiredAfter(
        ["A"],
        [
          { course: "B", ids: ["01"] },
          { course: "C", ids: [] },
        ],
        candidates,
      ),
    ).toEqual(["A", "B"]);
  });
});

describe("requiredAfter with an alternative", () => {
  const circuits = {
    code: "Y",
    credits: 4,
    sections: [],
    fulfils: ["X1", "X2"],
  };
  it("requires what the picked alternative counts for, not its own code", () => {
    expect(
      requiredAfter(["X1"], [{ course: "Y", ids: ["01"] }], [circuits]),
    ).toEqual(["X1", "X2"]);
  });
  it("still requires the course itself when nothing says it counts for others", () => {
    expect(
      requiredAfter([], [{ course: "B", ids: ["01"] }], candidates),
    ).toEqual(["B"]);
  });
});

describe("restrict with an alternative", () => {
  const y1 = section("Y", "01", "46T12");
  const both = { code: "Y", credits: 4, sections: [y1], fulfils: ["A", "B"] };
  it("leaves out the other ways to fulfil what the picked time fulfils", () => {
    const out = restrict([...candidates, both], [{ course: "Y", ids: ["01"] }]);
    expect(out.map((c) => c.code)).toEqual(["Y"]);
  });
  it("keeps the alternative out when an original time was picked", () => {
    const out = restrict([...candidates, both], [{ course: "A", ids: ["01"] }]);
    expect(out.map((c) => c.code)).toEqual(["A", "B"]);
  });
});

describe("splitCourses", () => {
  it("fixes the courses with one time and leaves open the ones with several", () => {
    const counts = { left: 4, sections: { "A-01": 2, "A-02": 2, "B-01": 4 } };
    const { fixed, open } = splitCourses(candidates, counts, "A");
    expect(fixed).toEqual([b1]);
    expect(open).toEqual([]);
  });
});

describe("weekEnd", () => {
  it("is 18h without evening classes and 22h30 with them", () => {
    expect(weekEnd([a1, b1])).toBe(18 * 60);
    const n = section("C", "01", "24N12");
    expect(weekEnd([a1, n])).toBe(22 * 60 + 30);
  });
});
