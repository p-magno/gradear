import { expect, it } from "vitest";
import {
  currentTerm,
  isRecent,
  invitations,
  normalizeName,
  type Asked,
  type Taken,
} from "../../../src/questionnaire/eligible";

const today = new Date("2027-01-10");
const course: Taken = {
  code: "TST0001",
  name: "Testing",
  term: "2026.2",
  status: "approved",
  professors: ["Ána Silva"],
  mention: "SS",
};
const key = "TST0001|ANA SILVA";
const empty: Asked = { never: false, snoozed: [], answered: [] };
function invite(
  rows: Taken[],
  asked = empty,
  count = 2,
  end: Date | null = null,
) {
  return invitations(
    rows,
    () => count,
    asked,
    today,
    (term) => (term === course.term ? end : null),
  );
}

it("counts back four terms from January 2027 (2027.1) through 2025.1 inclusive", () => {
  expect(currentTerm(today)).toBe("2027.1");
  expect(currentTerm(new Date("2027-07-31"))).toBe("2027.1");
  expect(currentTerm(new Date("2027-08-01"))).toBe("2027.2");
  for (const term of ["2025.1", "2026.2", "2027.1"])
    expect(isRecent(term, today)).toBe(true);
  for (const term of ["2024.2", "2027.2", "2026.3", "2026x2"])
    expect(isRecent(term, today)).toBe(false);
});
it("invites recent passes and failures once per course and professor", () => {
  expect(normalizeName("  Ána   silva ")).toBe("ANA SILVA");
  expect(
    invite([
      course,
      { ...course, professors: ["ana silva", "Bia"] },
      { ...course, code: "TST0002", status: "failed", mention: "MI" },
    ]),
  ).toEqual(
    [
      ["TST0001", "Ána Silva", "approved", "SS"],
      ["TST0001", "Bia", "approved", "SS"],
      ["TST0002", "Ána Silva", "failed", "MI"],
    ].map(([course, professor, status, mention]) => ({
      course,
      professor,
      status,
      mention,
      name: "Testing",
      term: "2026.2",
    })),
  );
});
it("skips old courses, missing professors and ineligible outcomes", () => {
  expect(
    invite([
      { ...course, term: "2024.2" },
      { ...course, professors: [] },
      { ...course, professors: [" "] },
      { ...course, status: "withdrawn" },
      { ...course, status: "waived" },
      { ...course, status: "credited" },
    ]),
  ).toEqual([]);
});
it("respects review counts and device preferences", () => {
  for (const count of [3, 4])
    expect(invite([course], empty, count)).toEqual([]);
  expect(invite([course], { ...empty, answered: [key] })).toEqual([]);
  expect(invite([course], { ...empty, never: true })).toEqual([]);
});
it("waits for a known term end for enrolled courses", () => {
  const rows: Taken[] = [{ ...course, status: "enrolled" }];
  expect(invite(rows)).toEqual([]);
  expect(invite(rows, empty, 0, new Date("2027-01-11"))).toEqual([]);
  for (const end of [today, new Date("2027-01-09")])
    expect(invite(rows, empty, 0, end)).toHaveLength(1);
});
it("restores the full list only when another pair qualifies", () => {
  const asked = { ...empty, snoozed: [key] };
  expect(
    invite(
      [course, { ...course, status: "withdrawn", code: "TST0002" }],
      asked,
    ),
  ).toEqual([]);
  const rows = [course, { ...course, professors: ["Bia"] }];
  expect(invite(rows, asked)).toEqual(invite(rows));
  expect(invite(rows, asked)).toHaveLength(2);
});

it("keeps the latest eligible attempt for a pair in either transcript order", () => {
  const earlier: Taken = {
    ...course,
    professors: ["ana silva"],
    term: "2025.2",
    status: "failed",
    mention: "MI",
  };
  const latest = invite([course]);
  expect(invite([earlier, course])).toEqual(latest);
  expect(invite([course, earlier])).toEqual(latest);
});
