import { describe, expect, it } from "vitest";
import { SITE_DESCRIPTION, SITE_NAME, pageTitle } from "../../src/app/site";

describe("pageTitle", () => {
  it("returns the site name when no page is given", () => {
    expect(pageTitle()).toBe("Gradear");
  });
  it("returns the site name for a blank page name", () => {
    expect(pageTitle("   ")).toBe("Gradear");
  });
  it("prefixes the trimmed page name", () => {
    expect(pageTitle("  Comparar ")).toBe("Comparar · Gradear");
  });
});

describe("site constants", () => {
  it("names the product", () => {
    expect(SITE_NAME).toBe("Gradear");
  });
  it("has a description", () => {
    expect(SITE_DESCRIPTION.length).toBeGreaterThan(0);
  });
});
