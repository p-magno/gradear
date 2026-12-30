import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join, resolve } from "node:path";
import { describe, expect, it } from "vitest";

const fetchScript = resolve("scripts/fetch-data.mts");
const baselineScript = resolve("scripts/write-baseline.mts");
const sample = resolve("data/sample");
const OFFERING = "data/offering/2027.1";

const section = (id: string, meetingTimes = "35M12", professor = "ANA") => ({
  id,
  professors: [professor],
  meetingTimes,
  campus: "gama",
  room: "S1",
  seats: { offered: 40, taken: 5 },
});

const offering = (
  collectedAt: string,
  courses: {
    code: string;
    name?: string;
    sections: ReturnType<typeof section>[];
  }[],
) => ({
  schemaVersion: 1,
  university: "unb",
  term: "2027.1",
  collectedAt,
  courses: courses.map(({ code, name = code, sections }) => ({
    code,
    name,
    hours: 60,
    sections,
  })),
});

function clone(files: Record<string, unknown>) {
  const dir = mkdtempSync(join(tmpdir(), "baseline-data-"));
  mkdirSync(join(dir, OFFERING), { recursive: true });
  mkdirSync(join(dir, "data/reviews"), { recursive: true });
  mkdirSync(join(dir, "data/catalog"), { recursive: true });
  cpSync(
    join(sample, "catalog.json"),
    join(dir, "data/catalog/components.json"),
  );
  cpSync(
    join(sample, "reviews-undb.json"),
    join(dir, "data/reviews/undb.json"),
  );
  cpSync(
    join(sample, "reviews-spreadsheet.json"),
    join(dir, "data/reviews/spreadsheet.json"),
  );
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(
      join(dir, OFFERING, name),
      typeof content === "string" ? content : JSON.stringify(content),
    );
  }
  return dir;
}

function runFetch(env: Record<string, string>) {
  const cwd = mkdtempSync(join(tmpdir(), "baseline-cwd-"));
  cpSync(sample, join(cwd, "data/sample"), { recursive: true });
  const result = spawnSync("node", [fetchScript], {
    cwd,
    encoding: "utf8",
    env: {
      ...process.env,
      GRADEAR_DATA_DIR: undefined,
      GRADEAR_DATA_TOKEN: undefined,
      GRADEAR_BASELINE_FILE: undefined,
      ...env,
    },
  });
  const termPath = join(cwd, "public/data/term.json");
  const changesPath = join(cwd, "public/data/changes.json");
  return {
    ...result,
    term: existsSync(termPath)
      ? JSON.parse(readFileSync(termPath, "utf8"))
      : null,
    changes: existsSync(changesPath)
      ? JSON.parse(readFileSync(changesPath, "utf8"))
      : null,
  };
}

describe("write-baseline and fetch-data changes.json", () => {
  it("generates a minimal baseline file with only code, name, unit, day and section times", () => {
    const dir = clone({
      "fcte.json": offering("2026-12-19", [
        {
          code: "FGA0073",
          name: "TEORIA DE ELETRÔNICA DIGITAL 1",
          sections: [section("01")],
        },
      ]),
    });
    const out = join(dir, "data/baseline/2027.1.json");
    const result = spawnSync(
      "node",
      [baselineScript, "--data-dir", dir, "--out", out],
      { encoding: "utf8" },
    );
    expect(result.status).toBe(0);
    expect(existsSync(out)).toBe(true);
    const text = readFileSync(out, "utf8");
    expect(text).not.toContain("ANA");
    expect(text).not.toContain("S1");
    expect(text).not.toContain("seats");
    const parsed = JSON.parse(text);
    expect(parsed.version).toBe(1);
    expect(parsed.term).toBe("2027.1");
    expect(parsed.courses.FGA0073.at).toBe("2026-12-19");
    expect(parsed.courses.FGA0073.sections).toEqual({
      "01": expect.any(String),
    });
  });

  it("warns and writes empty changes.json when no baseline file is present, without changing term.json", () => {
    const dir = clone({
      "fcte.json": offering("2026-12-19", [
        { code: "FGA0073", sections: [section("01")] },
      ]),
    });
    const { status, stderr, term, changes } = runFetch({
      GRADEAR_DATA_DIR: dir,
    });
    expect(status).toBe(0);
    expect(stderr).toMatch(/baseline|etiquetas/i);
    expect(term).not.toBeNull();
    expect(term.changes).toBeUndefined();
    expect(changes).toEqual({
      version: 1,
      term: "2027.1",
      at: "2026-12-19",
      courses: {},
    });
  });

  it("computes the diff into public/data/changes.json when data/baseline/2027.1.json exists", () => {
    const baseDir = clone({
      "fcte.json": offering("2026-12-19", [
        {
          code: "FGA0073",
          sections: [section("01", "24M12"), section("02", "35T23")],
        },
      ]),
    });
    const baselinePath = join(baseDir, "data/baseline/2027.1.json");
    const gen = spawnSync(
      "node",
      [baselineScript, "--data-dir", baseDir, "--out", baselinePath],
      { encoding: "utf8" },
    );
    expect(gen.status).toBe(0);

    // Same offering -> empty diff
    const same = runFetch({ GRADEAR_DATA_DIR: baseDir });
    expect(same.status).toBe(0);
    expect(same.changes.courses).toEqual({});

    // Updated offering -> opened, moved, gone
    writeFileSync(
      join(baseDir, OFFERING, "fcte.json"),
      JSON.stringify(
        offering("2027-01-18", [
          {
            code: "FGA0073",
            sections: [section("01", "35N12"), section("03", "46T23")],
          },
        ]),
      ),
    );
    const updated = runFetch({ GRADEAR_DATA_DIR: baseDir });
    expect(updated.status).toBe(0);
    expect(updated.term.changes).toBeUndefined();
    expect(updated.changes.courses.FGA0073).toEqual({
      since: "2026-12-19",
      opened: ["03"],
      moved: { "01": "seg e qua 08:00–09:50" },
      gone: { "02": "ter e qui 14:00–15:50" },
    });
  });

  it("fails the build with a clear message when the baseline file is invalid or for another term", () => {
    const dir = clone({
      "fcte.json": offering("2026-12-19", [
        { code: "FGA0073", sections: [section("01")] },
      ]),
    });
    mkdirSync(join(dir, "data/baseline"), { recursive: true });
    writeFileSync(join(dir, "data/baseline/2027.1.json"), "{ invalid");
    const broken = runFetch({ GRADEAR_DATA_DIR: dir });
    expect(broken.status).not.toBe(0);
    expect(broken.stderr).toMatch(/baseline/i);

    writeFileSync(
      join(dir, "data/baseline/2027.1.json"),
      JSON.stringify({ version: 1, term: "2026.2", units: {}, courses: {} }),
    );
    const wrongTerm = runFetch({ GRADEAR_DATA_DIR: dir });
    expect(wrongTerm.status).not.toBe(0);
    expect(wrongTerm.stderr).toMatch(/2027\.1/);
  });
});
