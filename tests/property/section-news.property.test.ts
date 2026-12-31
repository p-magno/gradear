import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { readCatalog } from "../../src/adapters/unb/catalog";
import { readOffering } from "../../src/adapters/unb/offering";
import {
  type Following,
  classListOf,
  followedCodes,
  markShown,
  readSeen,
  remember,
  sectionNews,
  seenText,
  unreadIn,
} from "../../src/news/section-news";
import { type Listed, rawList, rawTerm } from "../fixtures/class-list";

const CODES = ["FGA0001", "FGA0002", "FGA0003", "MAT0001"];
const NOTHING = { changed: [], opened: [] };

/** Few codes, ids and times, so that two lists often have something in common. */
const lists: fc.Arbitrary<Record<string, Listed>> = fc.dictionary(
  fc.constantFrom(...CODES),
  fc.record({
    name: fc.constantFrom("CÁLCULO 1", "FÍSICA 1"),
    unit: fc.constantFrom("FCTE", "MAT", null),
    equivalents: fc.subarray(CODES).map((codes) => codes.map((c) => [c])),
    sections: fc.dictionary(
      fc.constantFrom("01", "02", "03"),
      fc.record({
        meetingTimes: fc.constantFrom("24M12", "35T23", ""),
        campus: fc.constantFrom("gama", "darcy-ribeiro", "unknown"),
      }),
      { minKeys: 1 },
    ),
  }),
);
const students = fc.record({
  listed: fc.subarray(CODES),
  pending: fc.subarray(CODES),
  accepted: fc.subarray(CODES),
  saved: fc.subarray(CODES.flatMap((c) => [`${c}-01`, `${c}-02`])),
});
type Student = Pick<Following, "listed" | "pending" | "accepted" | "saved">;

function follow(
  courses: Record<string, Listed>,
  student: Student,
  at: string,
): Following {
  const raw = rawTerm(rawList(courses, at));
  const world = {
    offering: readOffering(raw.offering),
    catalog: readCatalog(raw),
  };
  return {
    ...world,
    ...student,
    list: classListOf(world),
    campuses: ["gama"],
    completed: null,
    direct: null,
  };
}
const see = (following: Following, seen = {}, unread?: ReadonlySet<string>) =>
  remember(seen, followedCodes(following), following.list, unread);

describe("the news of the sections, for any two lists", () => {
  it("tells only what is in one list and not in the other", async () => {
    await fc.assert(
      fc.property(lists, lists, students, (before, now, student) => {
        const seen = see(follow(before, student, "2026-12-19"));
        const after = follow(now, student, "2027-01-18");
        const { changed, opened } = sectionNews(seen, after);
        for (const { course, id, now: change } of changed) {
          expect(student.saved).toContain(`${course}-${id}`);
          expect(before[course].sections[id]).toMatchObject({
            meetingTimes: expect.stringMatching(/./),
          });
          expect(now[course]?.sections[id]).not.toEqual(
            expect.objectContaining(before[course].sections[id]),
          );
          if (change.kind === "renamed") {
            const peer = before[change.code];
            const sameCourse =
              peer?.name === before[course].name ||
              before[course].equivalents?.some(
                (codes) => codes.join() === change.code,
              );
            const timeOf = (section: Listed["sections"][string] | undefined) =>
              typeof section === "object" && "meetingTimes" in section
                ? section.meetingTimes
                : section;
            if (sameCourse) {
              expect(timeOf(peer?.sections[id])).not.toBe(
                timeOf(before[course].sections[id]),
              );
            }
          }
        }
        for (const { code, sections, countsFor } of opened) {
          expect(countsFor.size).toBeGreaterThan(0);
          for (const { id } of sections) {
            expect(now[code].sections).toHaveProperty(id);
            // It was not there, or it had no time.
            expect(before[code]?.sections[id] ?? { meetingTimes: "" }).toEqual(
              expect.objectContaining({ meetingTimes: "" }),
            );
          }
        }
      }),
      { numRuns: 1000 },
    );
  });

  it("is silent on the first visit, with the same list, with an older one and once read", async () => {
    await fc.assert(
      fc.property(lists, lists, students, (before, now, student) => {
        const first = follow(before, student, "2027-01-18");
        const seen = see(first);
        expect(sectionNews({}, first)).toEqual(NOTHING);
        expect(sectionNews(seen, first)).toEqual(NOTHING);
        expect(sectionNews(seen, follow(now, student, "2026-12-19"))).toEqual(
          NOTHING,
        );
        const after = follow(now, student, "2027-02-05");
        expect(sectionNews(see(after, seen), after)).toEqual(NOTHING);
      }),
      { numRuns: 1000 },
    );
  });

  it("says the same on every visit until it is read, also after the storage", async () => {
    await fc.assert(
      fc.property(lists, lists, students, (before, now, student) => {
        const seen = see(follow(before, student, "2026-12-19"));
        const after = follow(now, student, "2027-01-18");
        const news = sectionNews(seen, after);
        const text = seenText(see(after, seen, unreadIn(news)), "2027.1");
        const again = sectionNews(readSeen(text, "2027.1"), after);
        expect(again.changed).toEqual(news.changed);
        for (const { code } of news.opened) {
          expect(again.opened.map((course) => course.code)).toContain(code);
        }
      }),
      { numRuns: 1000 },
    );
  });

  it("says the same with or without the mark of what was shown, and marks it once", async () => {
    await fc.assert(
      fc.property(lists, lists, students, (before, now, student) => {
        const seen = see(follow(before, student, "2026-12-19"));
        const after = follow(now, student, "2027-01-18");
        const news = sectionNews(seen, after);
        const shown = markShown(seen, news.opened);
        expect(shown === seen).toBe(news.opened.length === 0);
        expect(sectionNews(shown, after)).toEqual(news);
        const text = seenText(see(after, shown, unreadIn(news)), "2027.1");
        const again = readSeen(text, "2027.1");
        expect(markShown(again, news.opened)).toBe(again);
      }),
      { numRuns: 1000 },
    );
  });
});
