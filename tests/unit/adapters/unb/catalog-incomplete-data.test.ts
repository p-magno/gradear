import { describe, expect, it } from "vitest";
import { readCatalog } from "../../../../src/adapters/unb/catalog";

// Invented data.
const source = {
  title: "Fonte inventada",
  publisher: "Universidade inventada",
  url: "https://example.test/dados",
  license: "CC BY",
};
const verified = {
  title: "Consulta inventada",
  publisher: "Universidade inventada",
  url: "https://example.test/consulta",
  checkedAt: "2026-12-21",
  count: 1,
};
const sourceOf = (from: unknown) =>
  readCatalog({ catalog: { source: from } }).source;

describe("the source of the catalogue", () => {
  it.each(["title", "publisher", "url", "license"])(
    "is not cited without its %s",
    (field) => {
      expect(sourceOf({ ...source, [field]: undefined })).toBeNull();
    },
  );

  it("is cited without a list of files, with no date for the expressions", () => {
    expect(sourceOf(source)).toMatchObject({
      title: source.title,
      equivalencesAt: null,
    });
  });

  it("says it was verified even when a single course was checked", () => {
    expect(sourceOf({ ...source, verified })?.verified).toEqual(verified);
  });

  it.each([
    ["title", undefined],
    ["publisher", undefined],
    ["url", undefined],
    ["checkedAt", undefined],
    ["count", undefined],
    ["count", "46"],
  ])("claims no verification when %s is %s", (field, value) => {
    const from = { ...source, verified: { ...verified, [field]: value } };
    expect(sourceOf(from)?.verified).toBeNull();
  });
});

describe("the courses of an incomplete catalogue", () => {
  it("skips the cited and offered entries it cannot identify", () => {
    const { courses } = readCatalog({
      catalog: {
        courses: { TST0001: null, TST0002: { unit: "U" }, TST0003: {} },
      },
      offering: { courses: [null, { name: "SEM CÓDIGO" }] },
    });
    expect([...courses.keys()]).toEqual([]);
  });

  it.each([
    ["an empty group", [["TST0002"], []]],
    ["a group with something that is not a code", [["TST0002", 3]]],
  ])("takes alternatives with %s as unknown", (_, alternatives) => {
    const { courses } = readCatalog({
      offering: {
        courses: [
          {
            code: "TST0001",
            name: "X",
            equivalents: alternatives,
            prerequisites: alternatives,
          },
        ],
      },
    });
    expect(courses.get("TST0001")).toMatchObject({
      equivalents: null,
      prerequisites: null,
    });
  });
});
