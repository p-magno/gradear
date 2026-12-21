import * as fc from "fast-check";
import { describe, expect, it } from "vitest";
import { pageTitle } from "../../src/app/site";

describe("pageTitle properties", () => {
  it("always ends with the site name", () => {
    fc.assert(
      fc.property(fc.option(fc.string(), { nil: undefined }), (page) => {
        expect(pageTitle(page).endsWith("Gradear")).toBe(true);
      }),
    );
  });
  it("starts with the trimmed page name when it is not blank", () => {
    fc.assert(
      fc.property(
        fc.string().filter((s) => s.trim() !== ""),
        (page) => {
          expect(pageTitle(page).startsWith(page.trim())).toBe(true);
        },
      ),
    );
  });
});
