import { spawnSync } from "node:child_process";
import {
  cpSync,
  existsSync,
  mkdirSync,
  mkdtempSync,
  readFileSync,
  rmSync,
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
  const curricula = join(cwd, "public/data/curricula.json");
  return {
    ...result,
    term: existsSync(out) ? JSON.parse(readFileSync(out, "utf8")) : null,
    curricula: existsSync(curricula)
      ? JSON.parse(readFileSync(curricula, "utf8"))
      : null,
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
    expect(term.offering.courses[0]).toMatchObject(only.courses[0]);
    expect(term.offering.collectedAt).toBe(only.collectedAt);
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

  it("fails above 350 KB compressed, saying so", () => {
    const big = offering("2026-12-19", "A1", "01");
    big.courses[0].name = randomBytes(400_000).toString("hex");
    const { status, stderr } = run({
      GRADEAR_DATA_DIR: clone({ "fcte.json": big }),
    });
    expect(status).not.toBe(0);
    expect(stderr).toMatch(/350 KB/);
  });
});

describe("fetch-data and the catalogue", () => {
  const catalog = JSON.parse(
    readFileSync(join(sample, "catalog.json"), "utf8"),
  );
  const offered = offering("2026-12-19", "FGA0073", "01");

  it("publishes equivalents, prerequisites and the cited courses with the source date", () => {
    const { status, term } = run({
      GRADEAR_DATA_DIR: clone({ "fcte.json": offered }),
    });
    expect(status).toBe(0);
    expect(term.offering.courses[0]).toMatchObject({
      unit: expect.any(String),
      equivalents: [["CIC0094"]],
      prerequisites: [],
    });
    expect(term.catalog.courses.CIC0094).toMatchObject({
      name: "CIRCUITOS DIGITAIS",
    });
    expect(term.catalog.source).toMatchObject({ license: "CC BY" });
    expect(JSON.stringify(term.catalog.source)).toContain("2022-03-28");
  });

  it("fails when the clone has no catalogue", () => {
    const dir = clone({ "fcte.json": offered });
    rmSync(join(dir, "data/catalog"), { recursive: true });
    const { status, term } = run({ GRADEAR_DATA_DIR: dir });
    expect(status).not.toBe(0);
    expect(term).toBeNull();
  });

  it("fails when the catalogue is not version 1", () => {
    const dir = clone({ "fcte.json": offered });
    writeFileSync(
      join(dir, "data/catalog/components.json"),
      JSON.stringify({ ...catalog, schemaVersion: 2 }),
    );
    const { status } = run({ GRADEAR_DATA_DIR: dir });
    expect(status).not.toBe(0);
  });
});

describe("fetch-data from the private repository", () => {
  const mock = (listing: unknown, failing = "", curricula: unknown = null) => {
    const dir = mkdtempSync(join(tmpdir(), "fetch-mock-"));
    const file = join(dir, "mock.mjs");
    writeFileSync(
      file,
      `const files = ${JSON.stringify({
        "fcte.json": offering("2026-12-19", "A1", "01"),
        "ic.json": offering("2026-12-18", "B2", "01"),
        "components.json": JSON.parse(
          readFileSync(join(sample, "catalog.json"), "utf8"),
        ),
        "undb.json": JSON.parse(
          readFileSync(join(sample, "reviews-undb.json"), "utf8"),
        ),
        "spreadsheet.json": JSON.parse(
          readFileSync(join(sample, "reviews-spreadsheet.json"), "utf8"),
        ),
        "6360-2.json": curriculum("6360/2"),
      })};
globalThis.fetch = async (url) => {
  const name = String(url).split("/").pop();
  console.error("GET " + String(url).replace("https://api.github.com/repos/p-magno/gradear-dados/contents/", ""));
  if (${JSON.stringify(failing)} && name === ${JSON.stringify(failing)}) return new Response("no", { status: 500 });
  if (name === "verified.json" || name === "lines.json" || name === "groups.json" || name === "questionnaire.json" || name === "avaliaunb.json" || name === "pass-rates.json") return new Response(null, { status: 404 });
  if (name === "2027.1") return Response.json(${JSON.stringify(listing)});
  if (name === "curriculum") {
    return ${JSON.stringify(curricula)} === null ? new Response("no", { status: 404 }) : Response.json(${JSON.stringify(curricula)});
  }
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
    const { status, stderr, term, curricula } = run(
      { GRADEAR_DATA_TOKEN: "t", GRADEAR_PUBLISH_REVIEWS: "1" },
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
      "GET data/catalog/components.json",
      "GET data/catalog/verified.json",
      "GET data/reviews/undb.json",
      "GET data/reviews/spreadsheet.json",
      "GET data/reviews/groups.json",
      "GET data/reviews/questionnaire.json",
      "GET data/reviews/avaliaunb.json",
      "GET data/reviews/pass-rates.json",
      "GET data/reviews/lines.json",
      "GET data/curriculum",
    ]);
    expect(curricula).toBeNull();
  });

  it("reads the curricula of the private repository when the folder is there", () => {
    const { status, stderr, curricula } = run(
      { GRADEAR_DATA_TOKEN: "t" },
      mock(listing, "", [
        { name: "6360-2.json", type: "file" },
        { name: "6360-2.rejected.json", type: "file" },
      ]),
    );
    expect(status).toBe(0);
    expect(curricula.curricula.map((c: { code: string }) => c.code)).toEqual([
      "6360/2",
    ]);
    expect(stderr).toContain("GET data/curriculum/6360-2.json");
    expect(stderr).not.toContain("rejected");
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

  it("fails the build when the catalogue cannot be read", () => {
    const { status, stderr, term } = run(
      { GRADEAR_DATA_TOKEN: "t" },
      mock(listing, "components.json"),
    );
    expect(status).not.toBe(0);
    expect(stderr).toMatch(/components\.json/);
    expect(term).toBeNull();
  });
});

describe("fetch-data and the ratings", () => {
  const professor = "ANA";
  const taught = offering("2026-12-19", "A1", "01");
  const ratings = (...reviews: object[]) =>
    JSON.stringify({
      schemaVersion: 1,
      source: "spreadsheet",
      collectedAt: "2026-12-20",
      reviews,
    });
  const review = {
    course: "A1",
    professor,
    count: 3,
    teaching: 0.9,
    recommend: 1,
    difficulty: 0.5,
    latest: "2026-03",
  };
  const build = (sheet: string | null, publish: string) => {
    const dir = clone({ "fcte.json": taught });
    const path = join(dir, "data/reviews/spreadsheet.json");
    if (sheet === null) rmSync(path);
    else writeFileSync(path, sheet);
    return run({ GRADEAR_DATA_DIR: dir, GRADEAR_PUBLISH_REVIEWS: publish });
  };

  it("only exports approved opinion fields for taught pairs when publication is enabled", () => {
    const dir = clone({ "fcte.json": offering("2026-12-19", "MAT0025", "01") });
    const shown = {
      course: "MAT0025",
      professor,
      aspect: "workload",
      stance: "neutral",
      text: "Há listas.",
      count: 2,
      latest: "2026-12",
    };
    const individual = { ...shown, count: 1, text: "Há exercícios." };
    const reports = [
      { ...shown, text: "Alunos relatam que há diálogo." },
      { ...individual, text: "Aluno relata que há diálogo." },
      { ...individual, text: "Uma pessoa relata que há diálogo." },
    ];
    const line = { ...shown, kind: "class" };
    writeFileSync(
      join(dir, "data/reviews/lines.json"),
      JSON.stringify({
        schemaVersion: 1,
        collectedAt: "2026-12-19",
        lines: [
          line,
          { ...line, ...individual },
          ...reports.map((report) => ({ ...line, ...report, kind: "conduct" })),
          ...reports.map((report) => ({
            ...line,
            ...report,
            kind: "conduct",
            count: report.count === 1 ? 2 : 1,
          })),
          { ...line, count: 0 },
          { ...line, count: 1.5 },
          { ...line, count: 1, kind: "conduct" },
          { ...line, kind: "conduct" },
          { ...line, course: "MAT0026" },
          { ...line, professor: "BIA" },
          { ...line, latest: "2026-13" },
        ],
      }),
    );
    const buildLines = (publish: string) =>
      run({ GRADEAR_DATA_DIR: dir, GRADEAR_PUBLISH_REVIEWS: publish }).term
        .lines;
    const conduct = reports.map((report) => ({
      ...shown,
      ...report,
      aspect: "conduct",
    }));
    expect(buildLines("1")).toEqual([shown, individual, ...conduct]);
    expect(buildLines("0")).toEqual([]);
  });

  it("reads AvaliaUnB when it is there, and keeps the credit of its sentences", () => {
    const dir = clone({ "fcte.json": offering("2026-12-22", "MAT0025", "01") });
    const row = {
      course: "MAT0025",
      professor: "ANA",
      count: 4,
      teaching: 0.875,
      recommend: null,
      difficulty: 0.25,
    };
    writeFileSync(
      join(dir, "data/reviews/avaliaunb.json"),
      JSON.stringify({
        schemaVersion: 1,
        source: "avaliaunb",
        collectedAt: "2026-12-22",
        reviews: [row, { ...row, count: 2 }],
      }),
    );
    const line = {
      course: "MAT0025",
      professor: "ANA",
      aspect: "grading",
      stance: "neutral",
      text: "Há listas.",
      kind: "class",
      count: 1,
      latest: "2026-11",
    };
    writeFileSync(
      join(dir, "data/reviews/lines.json"),
      JSON.stringify({
        schemaVersion: 1,
        collectedAt: "2026-12-22",
        lines: [
          { ...line, source: "avaliaunb" },
          { ...line, source: "groups" },
        ],
      }),
    );
    const { term } = run({
      GRADEAR_DATA_DIR: dir,
      GRADEAR_PUBLISH_REVIEWS: "1",
    });
    const site = term.reviews.find(
      ({ source }: { source: string }) => source === "avaliaunb",
    );
    expect(site.reviews).toEqual([
      row,
      { ...row, count: 2, teaching: null, difficulty: null },
    ]);
    expect(term.lines.map((x: { source?: string }) => x.source)).toEqual([
      "avaliaunb",
      undefined,
    ]);
  });

  it("keeps the aspect and the side, and tolerates old or unknown ones", () => {
    const dir = clone({ "fcte.json": offering("2026-12-19", "MAT0025", "01") });
    const line = {
      course: "MAT0025",
      professor,
      text: "Há listas.",
      kind: "class",
      count: 2,
      latest: "2019-03",
    };
    writeFileSync(
      join(dir, "data/reviews/lines.json"),
      JSON.stringify({
        schemaVersion: 1,
        collectedAt: "2026-12-19",
        lines: [
          { ...line, aspect: "schedule", stance: "negative" },
          line,
          { ...line, aspect: "parking", stance: "angry" },
          { ...line, aspect: "conduct" },
          {
            ...line,
            kind: "conduct",
            aspect: "teaching",
            text: "Alunos relatam que há atrasos.",
          },
        ],
      }),
    );
    const { term } = run({
      GRADEAR_DATA_DIR: dir,
      GRADEAR_PUBLISH_REVIEWS: "1",
    });
    expect(
      term.lines.map(
        (l: { aspect: string; stance: string; latest: string }) => [
          l.aspect,
          l.stance,
          l.latest,
        ],
      ),
    ).toEqual([
      ["schedule", "negative", "2019-03"],
      ["general", "neutral", "2019-03"],
      ["general", "neutral", "2019-03"],
      ["general", "neutral", "2019-03"],
      ["conduct", "neutral", "2019-03"],
    ]);
  });

  it("publishes the ratings of the groups when the file is there", () => {
    const dir = clone({ "fcte.json": taught });
    writeFileSync(
      join(dir, "data/reviews/groups.json"),
      JSON.stringify({
        schemaVersion: 1,
        source: "groups",
        collectedAt: "2026-12-20",
        reviews: [review],
      }),
    );
    const build = (publish: string) =>
      run({ GRADEAR_DATA_DIR: dir, GRADEAR_PUBLISH_REVIEWS: publish }).term;
    expect(build("1").reviews[2]).toMatchObject({
      source: "groups",
      reviews: [review],
    });
    expect(build("0").reviews).toEqual([]);
  });

  it("publishes only eligible questionnaire counts and known answer fields", () => {
    const dir = clone({ "fcte.json": taught });
    const traits = {
      fairExams: { yes: 1, partly: 2, no: 0 },
      attendance: { yes: 0, partly: 1, no: 3 },
      classEnd: { onTime: 2, early: 0, late: 1 },
      tutor: { yes: 0, of: 3 },
    };
    const row = {
      ...review,
      count: 5,
      counts: { teaching: 2, recommend: 5, difficulty: 3 },
    };
    writeFileSync(
      join(dir, "data/reviews/questionnaire.json"),
      JSON.stringify({
        schemaVersion: 1,
        source: "questionnaire",
        collectedAt: "2026-12-21",
        reviews: [
          {
            ...row,
            traits: {
              ...traits,
              attendance: { ...traits.attendance, extra: "discard" },
              material: { yes: 1, of: 2 },
            },
          },
          {
            ...row,
            traits: {
              fairExams: { yes: 1, partly: 0, no: 1 },
              attendance: { yes: -1, partly: 2, no: 4 },
              classEnd: { onTime: 3, early: "1", late: 0 },
              tutor: { yes: 4, of: 3 },
            },
          },
        ],
      }),
    );
    const build = (publish: string) =>
      run({ GRADEAR_DATA_DIR: dir, GRADEAR_PUBLISH_REVIEWS: publish }).term;
    expect(build("1").reviews[2]).toEqual({
      schemaVersion: 1,
      source: "questionnaire",
      collectedAt: "2026-12-21",
      reviews: [
        { ...row, teaching: null, traits },
        { ...row, teaching: null },
      ],
    });
    expect(build("0").reviews).toEqual([]);
  });

  it("asks three people of each number of the groups, one by one", () => {
    const dir = clone({ "fcte.json": taught });
    const groups = {
      ...review,
      count: 4,
      counts: { teaching: 2, recommend: 4, difficulty: 3 },
    };
    writeFileSync(
      join(dir, "data/reviews/groups.json"),
      JSON.stringify({
        schemaVersion: 1,
        source: "groups",
        collectedAt: "2026-12-20",
        reviews: [groups],
      }),
    );
    const { term } = run({
      GRADEAR_DATA_DIR: dir,
      GRADEAR_PUBLISH_REVIEWS: "1",
    });
    expect(term.reviews[2].reviews).toEqual([{ ...groups, teaching: null }]);
  });

  it("publishes both sources, only of who teaches and only with three answers", () => {
    const { status, term } = build(
      ratings(
        {
          ...review,
          comment: "private",
          traits: {
            tutor: { yes: 2, of: 3, who: "private" },
            oldExams: { yes: 1, of: 2 },
            project: { yes: 0, of: 3 },
            seminar: { yes: 5, of: 3 },
            material: { yes: 1.5, of: 3 },
            attendance: { yes: "3", of: 3 },
            gossip: { yes: 3, of: 3 },
          },
        },
        { ...review, course: "B2", count: 2 },
        { ...review, professor: "BIA" },
      ),
      "1",
    );
    expect(status).toBe(0);
    expect(term.reviewsPublished).toBe(true);
    expect(term.reviews.map((r: { source: string }) => r.source)).toEqual([
      "undb",
      "spreadsheet",
    ]);
    expect(term.reviews[1].reviews).toEqual([
      { ...review, traits: { tutor: { yes: 2, of: 3 } } },
      {
        ...review,
        course: "B2",
        count: 2,
        teaching: null,
        recommend: null,
        difficulty: null,
      },
    ]);
  });
  it("does not read nor publish any source while turned off", () => {
    for (const sheet of [ratings(review), null]) {
      const { status, term } = build(sheet, "0");
      expect(status).toBe(0);
      expect(term.reviewsPublished).toBe(false);
      expect(term.reviews).toEqual([]);
    }
  });
  it("stops the build when a published source is missing", () => {
    const { status, term } = build(null, "1");
    expect(status).not.toBe(0);
    expect(term).toBeNull();
  });

  it("publishes only valid pass rates for offered courses and taught professors when enabled", () => {
    const dir = clone({ "fcte.json": taught });
    writeFileSync(
      join(dir, "data/reviews/pass-rates.json"),
      JSON.stringify({
        schemaVersion: 1,
        collectedAt: "2026-12-21",
        rates: [
          {
            course: "A1",
            professor: null,
            students: 200,
            passed: 152,
            provisional: false,
            source: "LAI · Tamburetei, 2024–2025",
            extra: "discard",
          },
          {
            course: "A1",
            professor: null,
            students: 138,
            passed: 44,
            withdrawn: 19,
            provisional: false,
            source: "2023.1 a 2025.2",
          },
          {
            course: "A1",
            professor: null,
            students: 138,
            passed: 44,
            withdrawn: 95,
            provisional: false,
          },
          {
            course: "A1",
            professor: "ANA",
            students: 120,
            passed: 96,
            provisional: false,
            source: "UnB",
          },
          {
            course: "A1",
            professor: "Ána",
            students: 9,
            passed: 7,
            usualSeats: 40,
            provisional: true,
            note: "discard",
          },
          {
            course: "A1",
            professor: "ANA",
            students: 4,
            passed: 3,
            usualSeats: 10,
            provisional: true,
          },
          {
            course: "A1",
            professor: "ANA",
            students: 9,
            passed: 7,
            usualSeats: 50,
            provisional: true,
          },
          {
            course: "A1",
            professor: "ANA",
            students: 10,
            passed: 8,
            usualSeats: 0,
            provisional: true,
          },
          {
            course: "A1",
            professor: null,
            students: 10,
            passed: 8,
            usualSeats: 40,
            provisional: true,
          },
          {
            course: "A1",
            professor: "ANA",
            students: 10,
            passed: 11,
            provisional: false,
          },
          {
            course: "Z9",
            professor: null,
            students: 50,
            passed: 40,
            provisional: false,
          },
          {
            course: "A1",
            professor: "BIA",
            students: 20,
            passed: 15,
            provisional: false,
          },
        ],
      }),
    );
    const published = run({
      GRADEAR_DATA_DIR: dir,
      GRADEAR_PUBLISH_REVIEWS: "1",
    });
    expect(published.status).toBe(0);
    expect(published.term.passRates).toEqual({
      schemaVersion: 1,
      collectedAt: "2026-12-21",
      rates: [
        {
          course: "A1",
          professor: null,
          students: 200,
          passed: 152,
          provisional: false,
          source: "LAI · Tamburetei, 2024–2025",
        },
        {
          course: "A1",
          professor: null,
          students: 138,
          passed: 44,
          withdrawn: 19,
          provisional: false,
          source: "2023.1 a 2025.2",
        },
        {
          course: "A1",
          professor: "ANA",
          students: 120,
          passed: 96,
          provisional: false,
          source: "UnB",
        },
        {
          course: "A1",
          professor: "Ána",
          students: 9,
          passed: 7,
          usualSeats: 40,
          provisional: true,
        },
      ],
    });
    const hidden = run({
      GRADEAR_DATA_DIR: dir,
      GRADEAR_PUBLISH_REVIEWS: "0",
    });
    expect(hidden.status).toBe(0);
    expect(hidden.term.passRates).toBeUndefined();
  });

  it("omits passRates when pass-rates.json is absent or has an unknown schema", () => {
    const dir = clone({ "fcte.json": taught });
    const absent = run({
      GRADEAR_DATA_DIR: dir,
      GRADEAR_PUBLISH_REVIEWS: "1",
    });
    expect(absent.status).toBe(0);
    expect(absent.term.passRates).toBeUndefined();

    writeFileSync(
      join(dir, "data/reviews/pass-rates.json"),
      JSON.stringify({
        schemaVersion: 2,
        collectedAt: "2026-12-21",
        rates: [],
      }),
    );
    const invalid = run({
      GRADEAR_DATA_DIR: dir,
      GRADEAR_PUBLISH_REVIEWS: "1",
    });
    expect(invalid.status).toBe(0);
    expect(invalid.term.passRates).toBeUndefined();
  });
});

describe("fetch-data without data", () => {
  it("uses the invented sample", () => {
    const { status, term } = run({});
    expect(status).toBe(0);
    expect(term.sample).toBe(true);
  });
});

const curriculum = (code: string, extra: object = {}) => ({
  schemaVersion: 1,
  university: "unb",
  degree: "ENGENHARIA DE SOFTWARE",
  code,
  minHoursPerTerm: 120,
  maxHoursPerTerm: 450,
  courses: [],
  ...extra,
});

/** A clone of gradear-dados with an offering and the given files in the curriculum folder. */
function cloneWithCurricula(files: Record<string, unknown>) {
  const dir = clone({ "fcte.json": offering("2026-12-19", "A1", "01") });
  mkdirSync(join(dir, "data/curriculum"), { recursive: true });
  for (const [name, content] of Object.entries(files)) {
    writeFileSync(
      join(dir, "data/curriculum", name),
      typeof content === "string" ? content : JSON.stringify(content),
    );
  }
  return dir;
}

describe("fetch-data and the curricula", () => {
  it("publishes the curricula in a file of their own, not in term.json", () => {
    const dir = cloneWithCurricula({
      "6360-2.json": curriculum("6360/2", { effectiveFrom: "2024.2" }),
      "6360-1.json": curriculum("6360/1"),
      "6360-1.rejected.json": "not even json",
      "notes.txt": "ignored",
    });
    const { status, stdout, term, curricula } = run({ GRADEAR_DATA_DIR: dir });
    expect(status).toBe(0);
    expect(term).not.toHaveProperty("curricula");
    expect(curricula.curricula.map((c: { code: string }) => c.code)).toEqual([
      "6360/1",
      "6360/2",
    ]);
    expect(curricula.curricula[1].effectiveFrom).toBe("2024.2");
    expect(stdout).toMatch(/2 curricula/);
  });

  it("tells the unit of each course from the catalogue, null when the catalogue does not know it", () => {
    const course = (code: string) => ({
      code,
      name: code,
      hours: 60,
      suggestedTerm: 1,
      mandatory: true,
      prerequisites: [],
      equivalents: [],
    });
    const dir = cloneWithCurricula({
      "a.json": curriculum("6360/2", {
        courses: [course("FGA0146"), course("ZZZ9999")],
      }),
    });
    const { curricula } = run({ GRADEAR_DATA_DIR: dir });
    const [published] = curricula.curricula;
    expect(published.courses[0].unit).toMatch(/FACULDADE/);
    expect(published.courses[1].unit).toBeNull();
  });

  it("keeps the build going without the folder and publishes no file", () => {
    const { status, stdout, term, curricula } = run({
      GRADEAR_DATA_DIR: clone({
        "fcte.json": offering("2026-12-19", "A1", "01"),
      }),
    });
    expect(status).toBe(0);
    expect(term).not.toBeNull();
    expect(curricula).toBeNull();
    expect(stdout).toMatch(/no curricula/i);
  });

  it("fails the build when a curriculum file is broken", () => {
    const { status, curricula } = run({
      GRADEAR_DATA_DIR: cloneWithCurricula({ "bad.json": "{ broken" }),
    });
    expect(status).not.toBe(0);
    expect(curricula).toBeNull();
  });

  it("leaves out what is not a curriculum and says so", () => {
    const { status, stdout, curricula } = run({
      GRADEAR_DATA_DIR: cloneWithCurricula({
        "ok.json": curriculum("6360/2"),
        "odd.json": { hello: "world" },
      }),
    });
    expect(status).toBe(0);
    expect(curricula.curricula).toHaveLength(1);
    expect(stdout).toMatch(/odd\.json/);
  });

  it("publishes the invented sample when there is no source", () => {
    const { status, curricula } = run({});
    expect(status).toBe(0);
    expect(curricula.sample).toBe(true);
    expect(curricula.curricula.length).toBeGreaterThanOrEqual(3);
  });

  it("keeps valid curriculum confidence and omits invalid values", () => {
    const dir = cloneWithCurricula({
      "1.json": curriculum("6360/1", { confidence: "official" }),
      "2.json": curriculum("6360/2", { confidence: "hours-match" }),
      "3.json": curriculum("6360/3", { confidence: "unconfirmed" }),
      "4.json": curriculum("6360/4", { confidence: "guess" }),
      "5.json": curriculum("6360/5", { confidence: 42 }),
      "6.json": curriculum("6360/6"),
    });
    const { status, curricula } = run({ GRADEAR_DATA_DIR: dir });
    expect(status).toBe(0);
    const byCode = new Map<string, { code: string; confidence?: unknown }>(
      curricula.curricula.map((c: { code: string; confidence?: unknown }) => [
        c.code,
        c,
      ]),
    );
    expect(byCode.get("6360/1")?.confidence).toBe("official");
    expect(byCode.get("6360/2")?.confidence).toBe("hours-match");
    expect(byCode.get("6360/3")?.confidence).toBe("unconfirmed");
    expect(byCode.get("6360/4")).not.toHaveProperty("confidence");
    expect(byCode.get("6360/5")).not.toHaveProperty("confidence");
    expect(byCode.get("6360/6")).not.toHaveProperty("confidence");
  });
});
