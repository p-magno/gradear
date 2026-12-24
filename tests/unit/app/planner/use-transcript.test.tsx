// @vitest-environment jsdom
import { act, cleanup, renderHook } from "@testing-library/react";
import { createElement } from "react";
import { renderToString } from "react-dom/server";
import { afterEach, describe, expect, it, vi } from "vitest";
import {
  NO_RECORD,
  takenOf,
  unmarked,
  useRecord,
} from "../../../../src/app/planner/use-transcript";

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
  localStorage.clear();
});

const course = {
  code: "TST0001",
  name: "DISCIPLINA INVENTADA",
  term: "2031.1",
  status: "approved",
  professors: ["FULANO INVENTADO"],
};

/** What the screens get when the browser holds this text. */
function read(value: unknown) {
  localStorage.setItem(
    "gradear.transcript",
    typeof value === "string" ? value : JSON.stringify(value),
  );
  const { result, unmount } = renderHook(() => useRecord());
  const [record] = result.current;
  unmount();
  return record;
}

describe("the record read back from the browser", () => {
  it("keeps only course codes, once each", () => {
    const codes = ["TST0001", "TST0001", "<b>", 7];
    expect(read({ passed: codes, direct: codes, pending: codes })).toEqual({
      passed: ["TST0001"],
      direct: ["TST0001"],
      pending: ["TST0001"],
      names: {},
    });
  });
  it("keeps only the names that are text, under a course code", () => {
    expect(
      read({
        names: {
          TST0001: "Cálculo",
          TST0002: 5,
          TST0003: "",
          junk: "Invented",
        },
      }).names,
    ).toStrictEqual({ TST0001: "Cálculo" });
  });
  it("keeps every status and mention a transcript can bring", () => {
    const taken = [
      course,
      { ...course, status: "failed" },
      { ...course, status: "enrolled" },
      ...["SS", "MS", "MM", "MI", "II", "SR"].map((mention) => ({
        ...course,
        mention,
      })),
    ];
    expect(read({ taken }).taken).toEqual(taken);
  });
  it.each([
    ["nothing at all", null],
    ["a code that is not text", { ...course, code: ["TST0001"] }],
    ["a code that is not a course", { ...course, code: "junk" }],
    ["a name that is not text", { ...course, name: 5 }],
    ["a term that is not text", { ...course, term: ["2031.1"] }],
    ["something before the term", { ...course, term: "x2031.1" }],
    ["something after the term", { ...course, term: "2031.12" }],
    ["a status of no kind", { ...course, status: "withdrawn" }],
    ["professors that are not a list", { ...course, professors: "FULANO" }],
    ["no professor", { ...course, professors: [] }],
    ["one blank professor", { ...course, professors: ["FULANO", "  "] }],
    ["one professor that is not text", { ...course, professors: ["A", 3] }],
    ["a mention of no kind", { ...course, mention: "XX" }],
  ])("drops a taken course with %s", (_, item) => {
    expect(read({ taken: [item, course] }).taken).toEqual([course]);
  });
  it("forgets what it had when the saved text is broken", () => {
    expect(read({ passed: ["TST0001"] }).passed).toEqual(["TST0001"]);
    expect(read("{broken")).toEqual(NO_RECORD);
  });
  it("is empty in the page the server draws", () => {
    localStorage.setItem("gradear.transcript", '{"passed":["TST0001"]}');
    const Passed = () =>
      createElement("p", null, `passed:${useRecord()[0].passed.length}`);
    expect(renderToString(createElement(Passed))).toContain("passed:0");
  });
  it("shows what one screen saved to another one that is reading", () => {
    const writer = renderHook(() => useRecord());
    const reader = renderHook(() => useRecord());
    act(() => writer.result.current[1]({ ...NO_RECORD, passed: ["TST0002"] }));
    expect(reader.result.current[0].passed).toEqual(["TST0002"]);
  });
  it("keeps on screen what it showed when the browser refuses to save", () => {
    localStorage.setItem("gradear.transcript", '{"passed":["TST0001"]}');
    const { result } = renderHook(() => useRecord());
    // Another tab changes the record; this screen has not read it again.
    localStorage.setItem("gradear.transcript", '{"passed":["TST0003"]}');
    vi.spyOn(Storage.prototype, "setItem").mockImplementation(() => {
      throw new Error("full");
    });
    act(() => result.current[1]({ ...NO_RECORD, passed: ["TST0002"] }));
    expect(result.current[0].passed).toEqual(["TST0001"]);
  });
});

describe("what was taken", () => {
  it("is nothing when the record does not say how a course was passed", () => {
    expect(
      takenOf({ passed: ["TST0001"], pending: [], names: {} }),
    ).toStrictEqual(new Set());
  });
  it("stops counting a course that is no longer passed", () => {
    const record = {
      ...NO_RECORD,
      passed: ["TST0001", "TST0002"],
      direct: ["TST0001", "TST0002"],
    };
    expect(unmarked(record, new Set(["TST0001"]))).toMatchObject({
      passed: ["TST0002"],
      direct: ["TST0002"],
    });
  });
});
