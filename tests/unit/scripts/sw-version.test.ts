import { spawnSync } from "node:child_process";
import { mkdtempSync, mkdirSync, readFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const script = resolve("scripts/write-sw-version.mts");

function run(env: Record<string, string>) {
  const cwd = mkdtempSync(join(tmpdir(), "sw-version-"));
  mkdirSync(join(cwd, "public"));
  const result = spawnSync("node", [script], {
    cwd,
    env: {
      ...process.env,
      VERCEL_GIT_COMMIT_SHA: undefined,
      GITHUB_SHA: undefined,
      ...env,
    },
  });
  expect(result.status).toBe(0);
  return readFileSync(join(cwd, "public/sw-version.js"), "utf8");
}

describe("write-sw-version", () => {
  it("names the build after the commit", () => {
    expect(run({ VERCEL_GIT_COMMIT_SHA: "abcdef1234567890" })).toMatch(
      /^self\.GRADEAR_BUILD = "abcdef123456-[0-9a-z]+";\n$/,
    );
    expect(run({ GITHUB_SHA: "0123456789abcdef" })).toMatch(
      /GRADEAR_BUILD = "0123456789ab-/,
    );
  });

  it("still gives every local build its own name", () => {
    expect(run({})).toMatch(/GRADEAR_BUILD = "local-[0-9a-z]+";/);
  });
});
