import { spawnSync } from "node:child_process";
import {
  mkdtempSync,
  mkdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it } from "vitest";

const script = resolve("scripts/write-sw-version.mts");
let cwd: string;

beforeEach(() => {
  cwd = mkdtempSync(join(tmpdir(), "sw-version-"));
  for (const folder of ["brand", "icons", "scenery", "sounds"]) {
    mkdirSync(join(cwd, "public", folder), { recursive: true });
    writeFileSync(join(cwd, "public", folder, "a.png"), folder);
  }
});

afterEach(() => rmSync(cwd, { recursive: true }));

function run(env: Record<string, string> = {}) {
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
  return readFileSync(join(cwd, "public/sw.js"), "utf8");
}

const picturesOf = (worker: string) =>
  /^self\.GRADEAR_PICTURES = "([0-9a-f]{12})";$/m.exec(worker)?.[1];

describe("write-sw-version", () => {
  it("names the build after the commit", () => {
    expect(run({ VERCEL_GIT_COMMIT_SHA: "abcdef1234567890" })).toMatch(
      /^self\.GRADEAR_BUILD = "abcdef123456-[0-9a-z]+";\n/,
    );
    expect(run({ GITHUB_SHA: "0123456789abcdef" })).toMatch(
      /GRADEAR_BUILD = "0123456789ab-/,
    );
  });

  it("still gives every local build its own name", () => {
    expect(run()).toMatch(/GRADEAR_BUILD = "local-[0-9a-z]+";/);
  });

  it("writes the names inside the worker, so a visit asks for one file and not two", () => {
    const worker = run();
    expect(worker.endsWith(readFileSync("scripts/sw.js", "utf8"))).toBe(true);
    expect(worker).not.toContain("importScripts");
  });

  it("names the pictures after their content, whatever the build", () => {
    const first = picturesOf(run({ GITHUB_SHA: "0123456789abcdef" }));
    expect(first).toBeDefined();
    expect(picturesOf(run({ GITHUB_SHA: "fedcba9876543210" }))).toBe(first);
    writeFileSync(join(cwd, "public/scenery/a.png"), "repainted");
    const second = picturesOf(run());
    expect(second).not.toBe(first);
    writeFileSync(join(cwd, "public/sounds/a.png"), "recorded again");
    expect(picturesOf(run())).not.toBe(second);
  });
});
