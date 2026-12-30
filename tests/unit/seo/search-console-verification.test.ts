import { readFileSync } from "node:fs";
import { expect, it } from "vitest";

it("preserves the Google Search Console verification file exactly", () => {
  const content = readFileSync("public/google9f95e718872fe347.html", "utf8");
  expect(content).toBe("google-site-verification: google9f95e718872fe347.html");
});
