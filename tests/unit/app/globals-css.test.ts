import { readFileSync } from "node:fs";
import { expect, test } from "vitest";

test("no token of the page is set inside a layer, where the one outside always wins", () => {
  const css = readFileSync("src/app/globals.css", "utf8");
  const start = css.indexOf("@layer components {");
  const layer = css.slice(start, css.indexOf("\n}\n", start));
  expect(layer).toContain(".window {");
  expect(layer).not.toContain(":root");
});
