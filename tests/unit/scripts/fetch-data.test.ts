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
import { randomBytes } from "node:crypto";
import { describe, expect, it } from "vitest";

const script = resolve("scripts/fetch-data.mts");
const sample = resolve("data/sample");
const OFFERING = "data/offering/2027.1";

const section = (id: string, professor = "ANA") => ({
  id,
  professors: [professor],
  meetingTimes: "35M12",
  campus: "gama",
  room: null,
  seats: null,
});
const offering = (collectedAt: string, code: string, ...ids: string[]) => ({
  schemaVersion: 1,
  university: "unb",
  term: "2027.1",
  collectedAt,
  courses: [
    { code, name: code, hours: 60, sections: ids.map((id) => section(id)) },
  ],
});

/** A clone of gradear-dados with the given files in the offering folder. */
function clone(files: Record<string, unknown>) {
  const dir = mkdtempSync(join(tmpdir(), "fetch-data-"));
  mkdirSync(join(dir, OFFERING), { recursive: true });
  mkdirSync(join(dir, "data/reviews"), { recursive: true });
  cpSync(
    join(sample, "reviews-undb.json"),
    join(dir, "data/reviews/undb.json"),
  );
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(
      join(dir, OFFERING, name),
      typeof content === "string" ? content : JSON.stringify(content),
    );
  }
  return dir;
}

function run(env: Record<string, string>, args: string[] = []) {
  const cwd = mkdtempSync(join(tmpdir(), "fetch-data-cwd-"));
  cpSync(sample, join(cwd, "data/sample"), { recursive: true });
  const result = spawnSync("node", [...args, script], {
    cwd,
    encoding: "utf8",
    env: {
      ...process.env,
      GRADEAR_DATA_DIR: undefined,
      GRADEAR_DATA_TOKEN: undefined,
      ...env,
    },
  });
  const out = join(cwd, "public/data/term.json");
  return {
    ...result,
    term: existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : null,
  };
}

describe("fetch-data from a local clone", () => {
  it("joins every file of the folder and ignores the rejected ones", () => {
    const dir = clone({
      "fcte.json": offering("2026-12-19", "A1", "01"),
      "ic.json": offering("2026-12-17", "A1", "02"),
      "ic.rejected.json": "not even json",
      "notes.txt": "ignored",
    });
    const { status, stdout, term } = run({ GRADEAR_DATA_DIR: dir });
    expect(status).toBe(0);
    expect(term.offering.courses).toHaveLength(1);
    expect(term.offering.courses[0].sections).toHaveLength(2);
    expect(term.offering.collectedAt).toBe("2026-12-17");
    expect(stdout).toMatch(/2 offering files/);
    expect(stdout).toMatch(/KB compressed/);
  });

  it("gives with one file what it always gave", () => {
    const only = offering("2026-12-19", "A1", "01", "02");
    const { term } = run({ GRADEAR_DATA_DIR: clone({ "fcte.json": only }) });
    expect(term.offering).toEqual(only);
  });

  it("fails the build when one file is broken", () => {
    const dir = clone({
      "fcte.json": offering("2026-12-19", "A1", "01"),
      "ic.json": "{ broken",
    });
    const { status, term } = run({ GRADEAR_DATA_DIR: dir });
    expect(status).not.toBe(0);
    expect(term).toBeNull();
  });

  it("fails when fcte.json, the base unit, is not there", () => {
    const { status, stderr, term } = run({
      GRADEAR_DATA_DIR: clone({
        "ic.json": offering("2026-12-19", "B2", "01"),
      }),
    });
    expect(status).not.toBe(0);
    expect(stderr).toMatch(/fcte\.json/);
    expect(term).toBeNull();
  });

  it("fails when the folder has no offering file", () => {
    const { status } = run({
      GRADEAR_DATA_DIR: clone({ "fcte.rejected.json": "{}" }),
    });
    expect(status).not.toBe(0);
  });

  it("fails above 300 KB compressed, saying so", () => {
    const big = offering("2026-12-19", "A1", "01");
    big.courses[0].name = randomBytes(300_000).toString("hex");
    const { status, stderr } = run({
      GRADEAR_DATA_DIR: clone({ "fcte.json": big }),
    });
    expect(status).not.toBe(0);
    expect(stderr).toMatch(/300 KB/);
  });
});

describe("fetch-data from the private repository", () => {
  const mock = (listing: unknown, failing = "") => {
    const dir = mkdtempSync(join(tmpdir(), "fetch-mock-"));
    const file = join(dir, "mock.mjs");
    writeFileSync(
      file,
      `const files = ${JSON.stringify({
        "fcte.json": offering("2026-12-19", "A1", "01"),
        "ic.json": offering("2026-12-18", "B2", "01"),
        "undb.json": JSON.parse(
          readFileSync(join(sample, "reviews-undb.json"), "utf8"),
        ),
      })};
globalThis.fetch = async (url) => {
  const name = String(url).split("/").pop();
  console.error("GET " + String(url).replace("https://api.github.com/repos/p-magno/gradear-dados/contents/", ""));
  if (${JSON.stringify(failing)} && name === ${JSON.stringify(failing)}) return new Response("no", { status: 500 });
  if (name === "2027.1") return Response.json(${JSON.stringify(listing)});
  return new Response(JSON.stringify(files[name]));
};
`,
    );
    return ["--import", file];
  };
  const listing = [
    { name: "fcte.json", type: "file" },
    { name: "fcte.rejected.json", type: "file" },
    { name: "ic.json", type: "file" },
  ];

  it("lists the folder and reads each file, one after the other", () => {
    const { status, stderr, term } = run(
      { GRADEAR_DATA_TOKEN: "t" },
      mock(listing),
    );
    expect(status).toBe(0);
    expect(term.offering.courses.map((c: { code: string }) => c.code)).toEqual([
      "A1",
      "B2",
    ]);
    expect(stderr.match(/GET .*/g)).toEqual([
      "GET data/offering/2027.1",
      "GET data/offering/2027.1/fcte.json",
      "GET data/offering/2027.1/ic.json",
      "GET data/reviews/undb.json",
    ]);
  });

  it("fails when the list leaves out fcte.json", () => {
    const { status, stderr } = run(
      { GRADEAR_DATA_TOKEN: "t" },
      mock([{ name: "ic.json", type: "file" }]),
    );
    expect(status).not.toBe(0);
    expect(stderr).toMatch(/fcte\.json/);
  });

  it("fails the build when one file cannot be read", () => {
    const { status, term } = run(
      { GRADEAR_DATA_TOKEN: "t" },
      mock(listing, "ic.json"),
    );
    expect(status).not.toBe(0);
    expect(term).toBeNull();
  });
});

describe("fetch-data without data", () => {
  it("uses the invented sample", () => {
    const { status, term } = run({});
    expect(status).toBe(0);
    expect(term.sample).toBe(true);
  });
});
