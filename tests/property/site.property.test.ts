import fc from "fast-check";
import { describe, it } from "vitest";
import { pageTitle } from "../../src/app/site";

describe("pageTitle properties", () => {
  it("always ends with the site name", () => {
    fc.assert(
      fc.property(fc.option(fc.string(), { nil: undefined }), (page) =>
        pageTitle(page).endsWith("Gradear"),
      ),
    );
  });
  it("starts with the trimmed page name when it is not blank", () => {
    fc.assert(
      fc.property(
        fc.string().filter((s) => s.trim() !== ""),
        (page) => pageTitle(page).startsWith(page.trim()),
      ),
    );
  });
});
