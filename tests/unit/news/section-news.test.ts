import { describe, expect, it } from "vitest";
import { readCatalog } from "../../../src/adapters/unb/catalog";
import { readOffering } from "../../../src/adapters/unb/offering";
import {
  type Following,
  type Seen,
  classListOf,
  followedCodes,
  markShown,
  readSeen,
  remember,
  sectionNews,
  seenText,
  unreadIn,
} from "../../../src/news/section-news";
import { type Listed, rawList, rawTerm } from "../../fixtures/class-list";

type Courses = Readonly<Record<string, Listed>>;
type Student = Partial<
  Omit<Following, "offering" | "catalog" | "list" | "completed" | "direct">
> & {
  readonly at?: string;
  readonly missing?: Parameters<typeof rawTerm>[1];
  /** Units that only the curriculum tells. */
  readonly units?: Readonly<Record<string, string>>;
  readonly taken?: readonly string[];
};

const FIRST = "2026-12-19";
const LATER = "2027-01-18";

/** What a student follows in a list. */
function follow(
  courses: Courses,
  { at = FIRST, missing, units = {}, taken, ...student }: Student,
): Following {
  const raw = rawTerm(rawList(courses, at), missing);
  const world = {
    offering: readOffering(raw.offering),
    catalog: readCatalog(raw),
  };
  return {
    ...world,
    list: classListOf(world, (code) => units[code]),
    listed: [],
    pending: [],
    saved: [],
    accepted: [],
    campuses: ["gama"],
    completed: taken ? new Set(taken) : null,
    direct: taken ? new Set(taken) : null,
    ...student,
  };
}
const see = (following: Following, seen: Seen = {}, unread?: Set<string>) =>
  remember(seen, followedCodes(following), following.list, unread);

/** What the student is told of `now`, after having seen `before`. */
function told(
  before: Courses,
  now: Courses,
  { at = LATER, missing, ...student }: Student & { from?: Student },
) {
  const { from, ...rest } = student;
  const seen = see(follow(before, { ...rest, missing, ...from }));
  return sectionNews(seen, follow(now, { ...rest, missing, at }));
}
const NOTHING = { changed: [], opened: [] };
/** Only the codes and the ids, to read a test at a glance. */
const openedIn = ({ opened }: ReturnType<typeof told>) =>
  opened.map(({ code, sections }) => [code, sections.map(({ id }) => id)]);

const A = { sections: { "01": "24M12" } };
const A2 = { sections: { "01": "24M12", "02": "35T23" } };
const OTHER = { sections: { "01": "6N12" } };

describe("a section that opened", () => {
  it("is told for a course of the list, with the section itself", () => {
    const { changed, opened } = told(
      { FGA0001: A },
      { FGA0001: A2 },
      { listed: ["FGA0001"] },
    );
    expect(changed).toEqual([]);
    expect(opened).toMatchObject([
      {
        code: "FGA0001",
        countsFor: new Map([["FGA0001", [[]]]]),
        placed: [],
        sections: [{ course: "FGA0001", id: "02", campus: "gama" }],
      },
    ]);
  });

  it("is told for a course that had none, on the list or left in the degree", () => {
    const missing = { FGA0001: {} };
    for (const student of [{ listed: ["FGA0001"] }, { pending: ["FGA0001"] }]) {
      expect(
        openedIn(
          told(
            { FGA0009: OTHER },
            { FGA0009: OTHER, FGA0001: A },
            { ...student, missing },
          ),
        ),
      ).toEqual([["FGA0001", ["01"]]]);
    }
  });

  it("is not told for a course left in the degree that already had one", () => {
    expect(
      told({ FGA0001: A }, { FGA0001: A2 }, { pending: ["FGA0001"] }),
    ).toEqual(NOTHING);
  });

  it("is told of the course that counts as one without a section", () => {
    const missing = { FGA0001: { equivalents: [["FGA0002"]] } };
    const { opened } = told(
      { FGA0009: OTHER },
      { FGA0009: OTHER, FGA0002: A },
      { pending: ["FGA0001"], missing: { ...missing, FGA0002: {} } },
    );
    expect(opened).toMatchObject([
      { code: "FGA0002", countsFor: new Map([["FGA0001", [[]]]]) },
    ]);
  });

  it("is told once when it counts as two, with both", () => {
    const missing = {
      FGA0001: { equivalents: [["FGA0003"]] },
      FGA0002: { equivalents: [["FGA0003"]] },
      FGA0003: {},
    };
    const { opened } = told(
      { FGA0009: OTHER },
      { FGA0009: OTHER, FGA0003: A },
      { listed: ["FGA0001"], pending: ["FGA0002"], missing },
    );
    expect(opened).toMatchObject([
      {
        code: "FGA0003",
        countsFor: new Map([
          ["FGA0001", [[]]],
          ["FGA0002", [[]]],
        ]),
      },
    ]);
  });

  it("says what else the equivalence asks for, once both have sections", () => {
    const missing = {
      FGA0001: { equivalents: [["FGA0002", "FGA0003"]] },
      FGA0003: {},
    };
    const student = { pending: ["FGA0001"], missing };
    const before = { FGA0002: A };
    expect(told(before, { FGA0002: A2 }, student)).toEqual(NOTHING);
    expect(told(before, { FGA0002: A, FGA0003: A }, student).opened).toEqual([
      expect.objectContaining({
        code: "FGA0003",
        countsFor: new Map([["FGA0001", [["FGA0002"]]]]),
      }),
    ]);
  });

  it("groups each set of companions under the course it counts for", () => {
    const before = { FGA0003: A, FGA0004: A };
    const { opened } = told(
      before,
      { ...before, FGA0002: A },
      {
        pending: ["FGA0001", "FGA0005"],
        missing: {
          FGA0001: {
            equivalents: [
              ["FGA0002", "FGA0003"],
              ["FGA0002", "FGA0004"],
            ],
          },
          FGA0005: { equivalents: [["FGA0002"]] },
          FGA0002: {},
        },
      },
    );
    expect(opened).toHaveLength(1);
    expect(opened[0].countsFor).toEqual(
      new Map([
        ["FGA0001", [["FGA0003"], ["FGA0004"]]],
        ["FGA0005", [[]]],
      ]),
    );
  });

  it("leaves the equivalents of a course with sections alone, unless one was accepted", () => {
    const before = {
      FGA0001: { ...A, equivalents: [["FGA0002"]] },
      FGA0002: A,
    };
    const now = { ...before, FGA0002: A2 };
    const student = { listed: ["FGA0001"] };
    expect(told(before, now, student)).toEqual(NOTHING);
    expect(
      openedIn(told(before, now, { ...student, accepted: ["FGA0002"] })),
    ).toEqual([["FGA0002", ["02"]]]);
  });

  it("is only told at the accepted campuses, except for the first ones of a course", () => {
    const far = { meetingTimes: "35T23", campus: "ceilandia" };
    const student = { listed: ["FGA0001"], missing: { FGA0001: {} } };
    expect(
      told(
        { FGA0001: A },
        { FGA0001: { sections: { "01": "24M12", "02": far } } },
        student,
      ),
    ).toEqual(NOTHING);
    expect(
      openedIn(
        told(
          { FGA0009: OTHER },
          { FGA0009: OTHER, FGA0001: { sections: { "02": far } } },
          student,
        ),
      ),
    ).toEqual([["FGA0001", ["02"]]]);
    expect(
      openedIn(
        told(
          { FGA0009: OTHER },
          {
            FGA0009: OTHER,
            FGA0001: { sections: { "01": "24M12", "02": far } },
          },
          student,
        ),
      ),
    ).toEqual([["FGA0001", ["01"]]]);
  });

  it("tells apart the one that was on the list without a time", () => {
    const { opened } = told(
      { FGA0001: { sections: { "01": "" } } },
      { FGA0001: A2 },
      { pending: ["FGA0001"] },
    );
    expect(opened).toMatchObject([
      { sections: [{ id: "01" }, { id: "02" }], placed: ["01"] },
    ]);
  });

  it("is no news for a course already passed, itself or by an equivalent", () => {
    const now = { FGA0001: { ...A2, equivalents: [["FGA0002"]] } };
    const student = { listed: ["FGA0001"] };
    for (const taken of [["FGA0001"], ["FGA0002"]]) {
      expect(told({ FGA0001: A }, now, { ...student, taken })).toEqual(NOTHING);
    }
    expect(
      openedIn(told({ FGA0001: A }, now, { ...student, taken: ["FGA0003"] })),
    ).toEqual([["FGA0001", ["02"]]]);
  });

  it("is no news of an equivalent the transcript already counts", () => {
    const missing = {
      FGA0001: { equivalents: [["FGA0002"]] },
      FGA0002: {},
    };
    const before = { FGA0009: OTHER };
    const now = { FGA0009: OTHER, FGA0002: A };
    const context = { pending: ["FGA0001"], missing };
    const seen = see(follow(before, context));
    const after = follow(now, { ...context, at: LATER });
    expect(sectionNews(seen, after).opened).toHaveLength(1);
    expect(
      sectionNews(seen, {
        ...after,
        completed: new Set(["FGA0002"]),
        direct: new Set(),
      }),
    ).toEqual(NOTHING);
  });
});

describe("a section of a saved schedule", () => {
  const saved = { saved: ["FGA0001-01"] };

  it("is told when it left the list, with the time it had", () => {
    expect(
      told({ FGA0001: A2 }, { FGA0001: { sections: { "02": "35T23" } } }, saved)
        .changed,
    ).toEqual([
      {
        course: "FGA0001",
        name: "Nome Fga0001",
        id: "01",
        was: "seg e qua 08:00–09:50",
        now: { kind: "gone" },
      },
    ]);
  });

  it("is told when the whole course left the list of a unit still read", () => {
    const now = { FGA0009: OTHER };
    expect(told({ FGA0001: A, ...now }, now, saved).changed).toMatchObject([
      { id: "01", now: { kind: "gone" } },
    ]);
    // Nobody knows the unit: it may be the one that left.
    expect(told({ FGA0001: { ...A, unit: null }, ...now }, now, saved)).toEqual(
      NOTHING,
    );
  });

  it("is told when its time changed, from one to the other", () => {
    expect(
      told(
        { FGA0001: A },
        { FGA0001: { sections: { "01": "35N1234" } } },
        saved,
      ).changed,
    ).toMatchObject([
      {
        was: "seg e qua 08:00–09:50",
        now: { kind: "moved", times: "ter e qui 19:00–22:30" },
      },
    ]);
  });

  it("is told when it lost its time and no schedule can have it", () => {
    for (const now of [
      { sections: { "01": "" } },
      { sections: { "01": "24M12" }, hours: null },
    ]) {
      expect(
        told({ FGA0001: A }, { FGA0001: now }, saved).changed,
      ).toMatchObject([{ now: { kind: "unplaced" } }]);
    }
  });

  it("is told once, also in two schedules, and the others of the course are not", () => {
    const { changed } = told(
      { FGA0001: { sections: { "01": "24M12", "02": "35T23" } } },
      { FGA0001: { sections: { "03": "6M12" } } },
      { saved: ["FGA0001-01", "FGA0001-01"] },
    );
    expect(changed.map(({ id }) => id)).toEqual(["01"]);
  });
});

describe("no false alarm", () => {
  const both = { listed: ["FGA0001"], saved: ["FGA0001-01"] };

  it("on the first visit", () => {
    expect(sectionNews({}, follow({ FGA0001: A }, both))).toEqual(NOTHING);
  });

  it("with the same list, or a newer one that is the same", () => {
    expect(told({ FGA0001: A }, { FGA0001: A }, both)).toEqual(NOTHING);
    expect(
      told({ FGA0001: A }, { FGA0001: A }, { ...both, at: FIRST }),
    ).toEqual(NOTHING);
  });

  it("when only the professor, the room, the seats or the order changed", () => {
    const now = {
      "02": "35T23",
      "01": {
        meetingTimes: "4M12 2M12",
        professors: ["FULANA DE TESTE"],
        room: "S9",
        seats: { offered: 40, taken: 40, at: LATER },
      },
    };
    expect(told({ FGA0001: A2 }, { FGA0001: { sections: now } }, both)).toEqual(
      NOTHING,
    );
  });

  it("when the unit of the course is read for the first time", () => {
    const before = { MAT0001: { ...OTHER, unit: "MAT" } };
    const now = { ...before, FGA0001: A };
    const student = {
      listed: ["FGA0001"],
      units: { FGA0001: "FCTE" },
    };
    const seen = see(follow(before, student));
    expect(seen).toEqual({});
    const after = follow(now, { ...student, at: LATER });
    expect(sectionNews(seen, after)).toEqual(NOTHING);
    // From this list on, the next section is news.
    const next = follow(
      { ...before, FGA0001: A2 },
      { ...student, at: "2027-02-05" },
    );
    expect(openedIn(sectionNews(see(after, seen), next))).toEqual([
      ["FGA0001", ["02"]],
    ]);
  });

  it("when nobody knows the unit, but the curriculum may name it", () => {
    const before = { FGA0009: OTHER };
    const now = { FGA0009: OTHER, FGA0001: { ...A, unit: null } };
    const student = { pending: ["FGA0001"] };
    expect(told(before, now, student)).toEqual(NOTHING);
    expect(
      openedIn(told(before, now, { ...student, units: { FGA0001: "FCTE" } })),
    ).toEqual([["FGA0001", ["01"]]]);
  });

  it("when the unit left the list whole, and it comes back", () => {
    const math = { MAT0001: { ...OTHER, unit: "MAT" } };
    const seen = see(follow({ FGA0001: A, ...math }, both));
    const without = follow(math, { ...both, at: LATER });
    expect(sectionNews(seen, without)).toEqual(NOTHING);
    expect(see(without, seen)).toEqual(seen);
  });

  it("when an equivalence is new and the section is not", () => {
    const before = { FGA0002: A };
    const student = { pending: ["FGA0001"], missing: { FGA0001: {} } };
    const seen = see(follow(before, student));
    const now = follow(before, {
      ...student,
      at: LATER,
      missing: { FGA0001: { equivalents: [["FGA0002"]] } },
    });
    expect(sectionNews(seen, now)).toEqual(NOTHING);
  });

  it.each([
    ["the same name", { name: "CÁLCULO 1" }, {}],
    ["an equivalence", {}, { equivalents: [["FGA0002"]] }],
  ])(
    "when the course changed its code, known by %s",
    (_, about: Partial<Listed>, missing: { equivalents?: string[][] }) => {
      const before = { FGA0001: { ...A2, ...about } };
      const now = { FGA0002: { ...A2, ...about } };
      const { changed, opened } = told(before, now, {
        listed: ["FGA0001", "FGA0002"],
        saved: ["FGA0001-01"],
        missing: { FGA0001: missing, FGA0002: {} },
      });
      expect(opened).toEqual([]);
      expect(changed).toMatchObject([
        {
          course: "FGA0001",
          id: "01",
          now: { kind: "renamed", code: "FGA0002" },
        },
      ]);
    },
  );

  it.each(["", "6N12"])(
    "does not infer a new code for 01 from 02 when 01 is absent or moved (%s)",
    (time) => {
      const sections = { "02": "35T23", ...(time && { "01": time }) };
      const { changed } = told(
        { FGA0001: A2 },
        { FGA0002: { sections } },
        {
          saved: ["FGA0001-01", "FGA0001-02"],
          missing: { FGA0001: { equivalents: [["FGA0002"]] } },
        },
      );
      expect(changed).toMatchObject([
        { id: "01", now: { kind: "gone" } },
        { id: "02", now: { kind: "renamed", code: "FGA0002" } },
      ]);
    },
  );

  it("when the code changed and nothing tells the unit was read", () => {
    const course = { ...A, name: "CÁLCULO 1", unit: null };
    expect(told({ FGA0001: course }, { FGA0002: course }, both)).toEqual(
      NOTHING,
    );
  });

  it("does not take for a new code a course with another section, time or name", () => {
    const name = "CÁLCULO 1";
    const student = {
      listed: ["FGA0002"],
      saved: ["FGA0001-01"],
      missing: { FGA0001: {}, FGA0002: {} },
    };
    for (const [before, other] of [
      [{ FGA0001: { ...A, name } }, { sections: { "02": "24M12" }, name }],
      [{ FGA0001: { ...A, name } }, { sections: { "01": "24M34" }, name }],
      [{ FGA0001: { ...A, name } }, { ...A, name: "FÍSICA 1" }],
    ] as const) {
      const news = told(before, { FGA0002: other }, student);
      expect(news.changed[0].now).toEqual({ kind: "gone" });
      expect(openedIn(news)).toHaveLength(1);
    }
    // The old code still has sections: this one is only a course alike.
    const news = told(
      { FGA0001: { ...A2, name } },
      {
        FGA0001: { sections: { "02": "35T23" }, name },
        FGA0002: { ...A, name },
      },
      student,
    );
    expect(news.changed[0].now).toEqual({ kind: "gone" });
    expect(openedIn(news)).toEqual([["FGA0002", ["01"]]]);
  });

  it("says gone when another course with the same name and section was already there, even saving only one", () => {
    const name = "LÍNGUA PORTUGUESA";
    const before = {
      LET0468: { name, sections: { "01": "24M12", "02": "35T23" } },
      LET0555: { name, sections: { "01": "24M12" } },
    };
    const first = follow(before, { saved: ["LET0468-01"] });
    const seen = see(first);
    expect(seen.LET0468.peers).toEqual({ "01": ["LET0555"] });
    expect(seen.LET0555).toBeUndefined();
    const now = {
      LET0555: { name, sections: { "01": "24M12", "02": "6N12" } },
    };
    const news = sectionNews(
      seen,
      follow(now, { saved: ["LET0468-01"], at: LATER }),
    );
    expect(news.changed).toMatchObject([
      { course: "LET0468", id: "01", now: { kind: "gone" } },
    ]);
    expect(news.opened).toEqual([]);
  });

  it("says gone when both courses with the same name or equivalence were saved", () => {
    const before = {
      LET0468: { name: "LÍNGUA PORTUGUESA", sections: { "01": "24M12" } },
      LET0555: { name: "LÍNGUA PORTUGUESA", sections: { "01": "24M12" } },
      FCE0246: {
        name: "ANATOMIA",
        equivalents: [["FCTS0004"]],
        sections: { "01": "24M12", "02": "35T23" },
      },
      FCTS0004: {
        name: "ANATOMIA HUMANA",
        sections: { "01": "24M12", "02": "35T23" },
      },
    };
    const now = {
      LET0555: before.LET0555,
      FCTS0004: before.FCTS0004,
    };
    const news = told(before, now, {
      saved: ["LET0468-01", "LET0555-01", "FCE0246-01", "FCE0246-02"],
    });
    expect(news.changed).toMatchObject([
      { course: "LET0468", id: "01", now: { kind: "gone" } },
      { course: "FCE0246", id: "01", now: { kind: "gone" } },
      { course: "FCE0246", id: "02", now: { kind: "gone" } },
    ]);
    expect(news.opened).toEqual([]);
  });

  it("keeps an unread rename on the next visit and still warns if the new saved course leaves later", () => {
    const name = "LÍNGUA PORTUGUESA";
    const before = { LET0468: { name, sections: { "01": "24M12" } } };
    const renamed = {
      LET0555: { name, sections: { "01": "24M12" } },
      FGA0009: OTHER,
    };
    const seen = see(
      follow(before, { listed: ["LET0468", "LET0555"], saved: ["LET0468-01"] }),
    );
    const second = follow(renamed, {
      listed: ["LET0468", "LET0555"],
      saved: ["LET0468-01", "LET0555-01"],
      at: LATER,
    });
    const news = sectionNews(seen, second);
    expect(news.changed).toMatchObject([
      {
        course: "LET0468",
        id: "01",
        now: { kind: "renamed", code: "LET0555" },
      },
    ]);
    const kept = readSeen(
      seenText(see(second, seen, unreadIn(news)), "2027.1"),
      "2027.1",
    );
    expect(kept.LET0468).toEqual(seen.LET0468);
    expect(sectionNews(kept, second)).toEqual(news);
    const gone = follow(
      { FGA0009: OTHER },
      {
        listed: ["LET0468", "LET0555"],
        saved: ["LET0468-01", "LET0555-01"],
        at: "2027-02-05",
      },
    );
    expect(sectionNews(kept, gone).changed).toMatchObject([
      { course: "LET0468", id: "01", now: { kind: "gone" } },
      { course: "LET0555", id: "01", now: { kind: "gone" } },
    ]);
  });

  it("handles an existing peer and a real rename across two lists of the same day", () => {
    const name = "LÍNGUA PORTUGUESA";
    const both = {
      LET0468: { name, sections: { "01": "24M12" } },
      LET0555: { name, sections: { "01": "24M12" } },
    };
    const onlyNew = { LET0555: { name, sections: { "01": "24M12" } } };
    const student = { saved: ["LET0468-01"], at: FIRST };
    const seenBoth = see(follow(both, student));
    const afterBoth = follow(onlyNew, student);
    const goneNews = sectionNews(seenBoth, afterBoth);
    expect(goneNews.changed).toMatchObject([
      { course: "LET0468", id: "01", now: { kind: "gone" } },
    ]);
    const keptGone = see(afterBoth, seenBoth, unreadIn(goneNews));
    expect(keptGone.LET0468.peers).toEqual({ "01": ["LET0555"] });
    expect(sectionNews(keptGone, afterBoth)).toEqual(goneNews);

    const seenOld = see(
      follow({ LET0468: both.LET0468 }, { ...student, listed: ["LET0555"] }),
    );
    const afterOld = follow(onlyNew, { ...student, listed: ["LET0555"] });
    const renameNews = sectionNews(seenOld, afterOld);
    expect(renameNews.changed).toMatchObject([
      {
        course: "LET0468",
        id: "01",
        now: { kind: "renamed", code: "LET0555" },
      },
    ]);
    const keptRename = see(afterOld, seenOld, unreadIn(renameNews));
    expect(sectionNews(keptRename, afterOld)).toEqual(renameNews);
  });

  it("keeps accumulated peers when a peer's unit is missing on a visit and returns later", () => {
    const name = "LÍNGUA PORTUGUESA";
    const student = { saved: ["LET0468-01"] };
    const first = follow(
      {
        LET0468: { name, unit: "FCTE", sections: { "01": "24M12" } },
        LET0555: { name, unit: "MAT", sections: { "01": "24M12" } },
        FGA0009: OTHER,
      },
      student,
    );
    const seenFirst = see(first);
    expect(seenFirst.LET0468.peers).toEqual({ "01": ["LET0555"] });
    const unitMissing = follow(
      {
        LET0468: { name, unit: "FCTE", sections: { "01": "24M12" } },
        FGA0009: OTHER,
      },
      { ...student, at: LATER },
    );
    const seenMissing = see(unitMissing, seenFirst);
    expect(seenMissing.LET0468.peers).toEqual({ "01": ["LET0555"] });
    const back = follow(
      {
        LET0555: { name, unit: "MAT", sections: { "01": "24M12" } },
        FGA0009: OTHER,
      },
      { ...student, at: "2027-02-05" },
    );
    expect(sectionNews(seenMissing, back).changed).toMatchObject([
      { course: "LET0468", id: "01", now: { kind: "gone" } },
    ]);
  });

  it("accumulates peers in fixed order when a peer leaves and returns, even on the same day", () => {
    const name = "LÍNGUA PORTUGUESA";
    const student = { listed: ["LET0555"], saved: ["LET0468-01"] };
    const first = follow(
      {
        LET0468: { name, sections: { "01": "24M12" } },
        LET0555: { name, sections: { "01": "24M12" } },
      },
      student,
    );
    const seenFirst = see(first);
    const sameDayWithout = follow(
      {
        LET0468: { name, sections: { "01": "24M12" } },
        LET0478: { name, sections: { "01": "24M12" } },
      },
      student,
    );
    const seenWithout = see(sameDayWithout, seenFirst);
    expect(seenWithout.LET0468.peers).toEqual({ "01": ["LET0478", "LET0555"] });
    const back = follow(
      {
        LET0555: { name, sections: { "01": "24M12" } },
      },
      { ...student, at: LATER },
    );
    const news = sectionNews(seenWithout, back);
    expect(news.changed).toMatchObject([
      { course: "LET0468", id: "01", now: { kind: "gone" } },
    ]);
    expect(openedIn(news)).toEqual([["LET0555", ["01"]]]);
  });

  it("still says gone when the old course stayed frozen by another unread notice while the peer left and returned", () => {
    const name = "LÍNGUA PORTUGUESA";
    const student = { saved: ["LET0468-01", "LET0468-02"] };
    const first = follow(
      {
        LET0468: { name, sections: { "01": "24M12", "02": "35T23" } },
        LET0555: { name, sections: { "01": "24M12" } },
      },
      student,
    );
    const seenFirst = see(first);
    const movedOther = follow(
      {
        LET0468: { name, sections: { "01": "24M12", "02": "6N12" } },
      },
      { ...student, at: LATER },
    );
    const unread = unreadIn(sectionNews(seenFirst, movedOther));
    const seenFrozen = see(movedOther, seenFirst, unread);
    expect(seenFrozen.LET0468).toBe(seenFirst.LET0468);
    expect(seenFrozen.LET0468.at).toBe(FIRST);
    expect(seenFrozen.LET0468.sections).toEqual(seenFirst.LET0468.sections);
    expect(seenFrozen.LET0468.peers).toEqual({ "01": ["LET0555"] });
    const back = follow(
      {
        LET0555: { name, sections: { "01": "24M12" } },
      },
      { ...student, at: "2027-02-05" },
    );
    expect(sectionNews(seenFrozen, back).changed).toMatchObject([
      { course: "LET0468", id: "01", now: { kind: "gone" } },
      { course: "LET0468", id: "02", now: { kind: "gone" } },
    ]);
  });

  it.each([
    ["not followed", []],
    ["also followed", ["LET0555"]],
  ])(
    "records a new peer for an unchanged section while another section is unread (peer %s)",
    (_, listed) => {
      const name = "LÍNGUA PORTUGUESA";
      const student = { listed, saved: ["LET0468-01", "LET0468-02"] };
      const first = follow(
        {
          LET0468: { name, sections: { "01": "24M12", "02": "35T23" } },
          LET0478: { name, sections: { "02": "35T23" } },
          FGA0009: OTHER,
        },
        student,
      );
      const seenFirst = see(first);
      const second = follow(
        {
          LET0468: { name, sections: { "01": "24M12" } },
          LET0555: { name, sections: { "01": "24M12" } },
          FGA0009: OTHER,
        },
        { ...student, at: LATER },
      );
      const newsSecond = sectionNews(seenFirst, second);
      expect(newsSecond.changed).toMatchObject([
        { course: "LET0468", id: "02", now: { kind: "gone" } },
      ]);
      const seenSecond = see(second, seenFirst, unreadIn(newsSecond));
      expect(seenSecond.LET0468).toEqual({
        ...seenFirst.LET0468,
        peers: { "01": ["LET0555"], "02": ["LET0478"] },
      });
      expect(sectionNews(seenSecond, second).changed).toEqual(
        newsSecond.changed,
      );
      const third = follow(
        {
          LET0555: { name, sections: { "01": "24M12" } },
          FGA0009: OTHER,
        },
        { ...student, at: "2027-02-05" },
      );
      expect(sectionNews(seenSecond, third).changed).toMatchObject([
        { course: "LET0468", id: "01", now: { kind: "gone" } },
        { course: "LET0468", id: "02", now: { kind: "gone" } },
      ]);
    },
  );

  it("keeps an unread rename notice unchanged across two further visits with the same and a newer list", () => {
    const name = "LÍNGUA PORTUGUESA";
    const student = { saved: ["LET0468-01"] };
    const seenFirst = see(
      follow({ LET0468: { name, sections: { "01": "24M12" } } }, student),
    );
    const second = follow(
      { LET0555: { name, sections: { "01": "24M12" } } },
      { ...student, at: LATER },
    );
    const newsSecond = sectionNews(seenFirst, second);
    expect(newsSecond.changed).toMatchObject([
      {
        course: "LET0468",
        id: "01",
        now: { kind: "renamed", code: "LET0555" },
      },
    ]);
    const seenSecond = see(second, seenFirst, unreadIn(newsSecond));
    expect(seenSecond.LET0468).toBe(seenFirst.LET0468);
    const newsThird = sectionNews(seenSecond, second);
    expect(newsThird).toEqual(newsSecond);
    const seenThird = see(second, seenSecond, unreadIn(newsThird));
    expect(seenThird.LET0468).toBe(seenFirst.LET0468);

    const newer = follow(
      { LET0555: { name, sections: { "01": "24M12", "02": "35T23" } } },
      { ...student, at: "2027-02-05" },
    );
    expect(sectionNews(seenThird, newer).changed).toEqual(newsSecond.changed);
  });

  it("does not duplicate peer codes when the same pair is remembered twice", () => {
    const name = "LÍNGUA PORTUGUESA";
    const courses = {
      LET0468: { name, sections: { "01": "24M12" } },
      LET0555: { name, sections: { "01": "24M12" } },
    };
    const student = { saved: ["LET0468-01"] };
    const seenFirst = see(follow(courses, student));
    const seenSecond = see(
      follow(courses, { ...student, at: LATER }),
      seenFirst,
    );
    expect(seenSecond.LET0468.peers).toEqual({ "01": ["LET0555"] });
  });

  it("drops old peers of a section when its time changes or the section leaves", () => {
    const name = "LÍNGUA PORTUGUESA";
    const student = { saved: ["LET0468-01"] };
    const first = follow(
      {
        LET0468: { name, sections: { "01": "24M12" } },
        LET0555: { name, sections: { "01": "24M12" } },
        FGA0009: OTHER,
      },
      student,
    );
    const seenFirst = see(first);
    const moved = follow(
      {
        LET0468: { name, sections: { "01": "35T23" } },
        FGA0009: OTHER,
      },
      { ...student, at: LATER },
    );
    const seenMoved = see(moved, seenFirst);
    expect(seenMoved.LET0468.peers).toBeUndefined();
    const renamed = follow(
      {
        LET0555: { name, sections: { "01": "35T23" } },
        FGA0009: OTHER,
      },
      { ...student, at: "2027-02-05" },
    );
    expect(sectionNews(seenMoved, renamed).changed).toMatchObject([
      {
        course: "LET0468",
        id: "01",
        now: { kind: "renamed", code: "LET0555" },
      },
    ]);

    const gone = follow({ FGA0009: OTHER }, { ...student, at: LATER });
    expect(see(gone, seenFirst).LET0468.peers).toBeUndefined();
  });

  it("keeps the current rename notice when reading an older seen list without peers", () => {
    const legacy = readSeen(
      JSON.stringify({
        version: 1,
        term: "2027.1",
        courses: {
          LET0468: {
            at: FIRST,
            name: "Língua Portuguesa",
            unit: "FCTE",
            sections: { "01": "3.0.3.0.0.0" },
          },
        },
      }),
      "2027.1",
    );
    const now = follow(
      { LET0555: { name: "LÍNGUA PORTUGUESA", sections: { "01": "24M12" } } },
      { saved: ["LET0468-01"], at: LATER },
    );
    expect(sectionNews(legacy, now).changed).toMatchObject([
      {
        course: "LET0468",
        id: "01",
        now: { kind: "renamed", code: "LET0555" },
      },
    ]);
  });

  it("when the site goes back to an older list, and the newer one is still the last seen", () => {
    const older = follow({ FGA0001: A }, both);
    const newer = follow({ FGA0001: A2 }, { ...both, at: LATER });
    const saved = { ...both, saved: ["FGA0001-02"] };
    const seen = see(newer, see(older));
    const back = follow({ FGA0001: A }, saved);
    expect(sectionNews(seen, back)).toEqual(NOTHING);
    expect(see(back, seen)).toEqual(seen);
    expect(sectionNews(seen, { ...newer, ...saved })).toEqual(NOTHING);
  });

  it("when the older list had the course under another code", () => {
    const name = "CÁLCULO 1";
    const seen = see(
      follow({ FGA0001: { ...A, name } }, { ...both, at: LATER }),
    );
    const back = follow({ FGA0002: { ...A, name } }, both);
    expect(sectionNews(seen, back)).toEqual(NOTHING);
  });

  it("when it goes back and both lists have the same day", () => {
    const older = follow({ FGA0001: A }, both);
    const newer = follow({ FGA0001: A2 }, both);
    const seen = see(newer, see(older));
    const back = follow({ FGA0001: A }, { ...both, saved: ["FGA0001-02"] });
    expect(sectionNews(seen, back)).toEqual(NOTHING);
    expect(see(back, seen)).toEqual(seen);
    // Seen again without a change, it still knows the one before.
    expect(see(newer, seen)).toEqual(seen);
    // A list of another day that has less is a real change.
    const later = follow(
      { FGA0001: A },
      { ...both, saved: ["FGA0001-02"], at: LATER },
    );
    expect(sectionNews(seen, later).changed).toMatchObject([
      { id: "02", now: { kind: "gone" } },
    ]);
  });
});

describe("the list last seen", () => {
  const student = { listed: ["FGA0001", "FGA0002"], saved: ["FGA0001-01"] };
  const before = { FGA0001: A, FGA0002: A };
  const now = {
    FGA0001: { sections: { "01": "35T23" } },
    FGA0002: { sections: { "01": "35T23" } },
  };

  it("waits for the student where there is something unread, and moves on in the rest", () => {
    const seen = see(follow(before, student));
    const after = follow(now, { ...student, at: LATER });
    const unread = unreadIn(sectionNews(seen, after));
    expect([...unread]).toEqual(["FGA0001"]);
    const kept = see(after, seen, unread);
    expect(kept.FGA0001).toEqual(seen.FGA0001);
    expect(kept.FGA0002.at).toBe(LATER);
    expect(sectionNews(kept, after)).toEqual(sectionNews(seen, after));
  });

  it("does not tell again what was read, nor what came undone before it was read", () => {
    const seen = see(follow(before, student));
    const after = follow(now, { ...student, at: LATER });
    expect(sectionNews(see(after, seen), after)).toEqual(NOTHING);
    const undone = follow(before, { ...student, at: "2027-02-05" });
    expect(sectionNews(seen, undone)).toEqual(NOTHING);
  });

  it("also moves on for an accepted equivalent of a course that has sections again", () => {
    const missing = { FGA0001: { equivalents: [["FGA0002"]] } };
    const accepting = { pending: ["FGA0001"], accepted: ["FGA0002"] };
    const seen = see(follow({ FGA0002: A }, { ...accepting, missing }));
    const after = follow(
      { FGA0001: { ...A, equivalents: [["FGA0002"]] }, FGA0002: A2 },
      { ...accepting, at: LATER },
    );
    expect(openedIn(sectionNews(seen, after))).toEqual([
      ["FGA0001", ["01"]],
      ["FGA0002", ["02"]],
    ]);
    expect(sectionNews(see(after, seen), after)).toEqual(NOTHING);
  });

  it("keeps what it knows of a course that is not followed now", () => {
    const seen = see(follow(before, student));
    const fewer = follow(before, { listed: ["FGA0002"], at: LATER });
    expect(see(fewer, seen).FGA0001).toEqual(seen.FGA0001);
  });

  it("keeps the last name of a course that left the list", () => {
    const seen = see(follow(before, student));
    const left = follow({ FGA0002: A }, { ...student, at: LATER });
    const gone = see(left, seen);
    expect(gone.FGA0001).toEqual({
      at: LATER,
      name: "Nome Fga0001",
      unit: "FCTE",
      sections: {},
    });
    // Its unit is still known on the next visit.
    const back = follow(before, { ...student, at: "2027-02-05" });
    expect(openedIn(sectionNews(gone, back))).toEqual([["FGA0001", ["01"]]]);
    const units = { FGA0001: "FCTE" };
    expect(see(follow({ FGA0002: A }, { ...student, units })).FGA0001).toEqual({
      at: FIRST,
      name: "FGA0001",
      unit: "FCTE",
      sections: {},
    });
  });

  it("follows the schedules, the list, what is left and what may take their place", () => {
    const following = follow(
      {
        FGA0001: { ...A, equivalents: [["FGA0005"]] },
        FGA0002: { ...A, equivalents: [["FGA0006", "FGA0007"]] },
      },
      {
        saved: ["FGA0003-01"],
        listed: ["FGA0001"],
        pending: ["FGA0002", "FGA0004"],
        missing: { FGA0004: { equivalents: [["FGA0008"]] } },
      },
    );
    expect(followedCodes(following)).toEqual([
      "FGA0003",
      "FGA0001",
      "FGA0002",
      "FGA0004",
      "FGA0005",
      "FGA0008",
    ]);
  });
});

describe("the new sections the card already showed", () => {
  const student = { listed: ["FGA0001", "FGA0002"] };
  const before = { FGA0001: A, FGA0002: A };
  const A3 = { sections: { ...A2.sections, "03": "35T45" } };
  const seen = see(follow(before, student));
  const after = follow({ ...before, FGA0001: A2 }, { ...student, at: LATER });
  const { opened } = sectionNews(seen, after);
  const shown = markShown(seen, opened);

  it("are written down once, only on their own course", () => {
    expect(shown).toEqual({
      ...seen,
      FGA0001: { ...seen.FGA0001, shown: ["02"] },
    });
    expect(markShown(shown, opened)).toBe(shown);
    expect(markShown(seen, [])).toBe(seen);
  });

  it("are still told on every visit, with the mark, until they are read", () => {
    expect(sectionNews(shown, after)).toEqual(sectionNews(seen, after));
    const waiting = see(after, shown, unreadIn({ changed: [], opened }));
    expect(waiting.FGA0001).toEqual(shown.FGA0001);
    expect(markShown(waiting, opened)).toBe(waiting);
    expect(see(after, waiting).FGA0001).not.toHaveProperty("shown");
  });

  it("tell apart one that opened later, in the same course or in another", () => {
    for (const [now, code, ids] of [
      [{ ...before, FGA0001: A3 }, "FGA0001", ["02", "03"]],
      [{ FGA0001: A2, FGA0002: A2 }, "FGA0002", ["02"]],
    ] as const) {
      const news = sectionNews(shown, follow(now, { ...student, at: LATER }));
      expect(markShown(shown, news.opened)[code].shown).toEqual(ids);
    }
  });

  it("count one that was there without a time", () => {
    const untimed = see(
      follow({ FGA0001: { sections: { "01": "" } } }, student),
    );
    const timed = follow({ FGA0001: A }, { ...student, at: LATER });
    const news = sectionNews(untimed, timed);
    expect(markShown(untimed, news.opened).FGA0001.shown).toEqual(["01"]);
  });

  it("leave no mark where the list was erased, or already has them", () => {
    expect(markShown({}, opened)).toEqual({});
    const read = see(after, seen);
    expect(markShown(read, opened)).toBe(read);
  });

  it("come back as they were written, and an odd mark costs nothing else", () => {
    const back = (value: unknown) =>
      readSeen(
        JSON.stringify({
          version: 1,
          term: "2027.1",
          courses: { FGA0001: { ...seen.FGA0001, shown: value } },
        }),
        "2027.1",
      ).FGA0001;
    expect(readSeen(seenText(shown, "2027.1"), "2027.1")).toEqual(shown);
    for (const odd of [undefined, null, 4, "02", {}, { "02": true }, [], [2]]) {
      expect(back(odd)).toEqual(seen.FGA0001);
    }
    expect(back(["02"])).toEqual(shown.FGA0001);
  });
});

describe("what is kept on the device", () => {
  const list = follow(
    { FGA0001: { sections: { "01": "24M12", "02": "" } } },
    { listed: ["FGA0001"] },
  );
  const again = follow({ FGA0001: A2 }, { listed: ["FGA0001"] });
  const seen = see(again, see(list));

  it("comes back as it was written", () => {
    expect(seen.FGA0001.before).toBeDefined();
    expect(readSeen(seenText(seen, "2027.1"), "2027.1")).toEqual(seen);
  });

  it("starts over in another term, in another shape and with what makes no sense", () => {
    const good = JSON.parse(seenText(seen, "2027.1"));
    expect(readSeen(JSON.stringify(good), "2027.2")).toEqual({});
    for (const odd of [
      null,
      "",
      "{",
      "3",
      "null",
      "[]",
      JSON.stringify({ ...good, version: 0 }),
      JSON.stringify({ ...good, version: undefined }),
      JSON.stringify({ ...good, courses: null }),
      JSON.stringify({ ...good, courses: 4 }),
    ]) {
      expect(readSeen(odd, "2027.1")).toEqual({});
    }
  });

  it("leaves out only the course that is odd", () => {
    const { FGA0001: fine } = seen;
    const courses = {
      FGA0001: fine,
      nada: fine,
      FGA0002: null,
      FGA0003: { ...fine, at: "ontem" },
      FGA0004: { ...fine, at: 4 },
      FGA0005: { ...fine, sections: null },
      FGA0006: { ...fine, sections: "01" },
      FGA0007: { ...fine, sections: { "01": "seg" } },
      FGA0008: { ...fine, sections: { "01": 4 } },
      FGA0009: { ...fine, name: 4, unit: 4, before: { "01": "seg" } },
      FGA0010: { ...fine, peers: 4 },
      FGA0011: { ...fine, peers: ["LET0555"] },
      FGA0012: { ...fine, peers: { "01": "LET0555" } },
      FGA0013: { ...fine, peers: { "01": ["nada"] } },
      FGA0014: { ...fine, peers: { "01": [] } },
      FGA0015: { ...fine, peers: {} },
      FGA0016: { ...fine, peers: { "01": ["LET0555"] } },
    };
    const read = readSeen(
      JSON.stringify({ version: 1, term: "2027.1", courses }),
      "2027.1",
    );
    expect(Object.keys(read)).toEqual([
      "FGA0001",
      "FGA0009",
      "FGA0010",
      "FGA0011",
      "FGA0012",
      "FGA0013",
      "FGA0014",
      "FGA0015",
      "FGA0016",
    ]);
    expect(read.FGA0009).toEqual({
      at: fine.at,
      name: "",
      unit: null,
      sections: fine.sections,
    });
    for (const code of [
      "FGA0010",
      "FGA0011",
      "FGA0012",
      "FGA0013",
      "FGA0014",
      "FGA0015",
    ]) {
      expect(read[code]).toEqual(fine);
    }
    expect(read.FGA0016).toEqual({ ...fine, peers: { "01": ["LET0555"] } });
  });
});
