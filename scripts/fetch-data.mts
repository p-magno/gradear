import "./resolve-ts.mts";
import { spawnSync } from "node:child_process";
import {
  existsSync,
  lstatSync,
  mkdirSync,
  mkdtempSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import {
  checkSize,
  mergeOfferings,
  withFreshSeats,
} from "./merge-offerings.mts";
import { publishCatalog } from "./publish-catalog.mts";
import { unitsWithoutBand } from "../src/app/sound/bands.ts";
import {
  isWithdrawn,
  type PassRateRow,
  type PassRatesFile,
  percentagesIn,
} from "../src/adapters/unb/pass-rates.ts";
import { normalizeName } from "../src/questionnaire/eligible.ts";
import {
  ASPECT_IDS,
  type AspectId,
  type Counts,
  type Opinion,
  STANCES,
  type Trait,
  type TraitId,
  TRAIT_IDS,
} from "../src/adapters/unb/reviews.ts";

const { readCatalog } = await import("../src/adapters/unb/catalog.ts");
const { readOffering } = await import("../src/adapters/unb/offering.ts");
const { computeBaselineChanges, emptyBaselineChanges, parseBaseline } =
  await import("../src/news/baseline-changes.ts");

// Puts the data where the site serves them (ADR 0016), from the first source available:
//   GRADEAR_DATA_DIR    a local clone of gradear-dados
//   GRADEAR_DATA_TOKEN  a read-only token for the private repository
//   neither             the invented sample, which the screen labels as such
const REPOSITORY = "p-magno/gradear-dados";
const FILES = {
  catalog: {
    path: "data/catalog/components.json",
    sample: "data/sample/catalog.json",
  },
  undb: {
    path: "data/reviews/undb.json",
    sample: "data/sample/reviews-undb.json",
  },
  spreadsheet: {
    path: "data/reviews/spreadsheet.json",
    sample: "data/sample/reviews-spreadsheet.json",
  },
};
// Not there until gradear-dados publishes it; the invented sample has none.
const VERIFIED_CATALOG_PATH = "data/catalog/verified.json";
const QUESTIONNAIRE_PATH = "data/reviews/questionnaire.json";
const AVALIAUNB_PATH = "data/reviews/avaliaunb.json";
const GROUPS_PATH = "data/reviews/groups.json";
const PASS_RATES_PATH = "data/reviews/pass-rates.json";
// One file per unit, all in the same format; the ones the collector rejected stay out.
const OFFERING_DIR = "data/offering/2027.1";
const OFFERING_SAMPLE = "data/sample/offering.json";
// The FCTE is the base unit: a list without it is partial, and a partial site must not go up.
const BASE_UNIT = "fcte.json";
function withBase(names: string[]): string[] {
  if (!names.includes(BASE_UNIT)) {
    throw new Error(`${OFFERING_DIR}/${BASE_UNIT} is not in the offering list`);
  }
  return names;
}
const isOffering = (name: string) =>
  name.endsWith(".json") && !name.endsWith(".rejected.json");
// One file per version of a degree's curriculum; the folder may not exist yet.
const CURRICULUM_DIR = "data/curriculum";
const CURRICULUM_SAMPLE = "data/sample/curriculum";
const { GRADEAR_DATA_TOKEN: token } = process.env;
const dir =
  process.env.GRADEAR_DATA_DIR || (token ? await download(token) : undefined);
// Professor ratings stay off the public site until the owner turns them on (ADR 0028).
const publishReviews = process.env.GRADEAR_PUBLISH_REVIEWS === "1";

/**
 * The folder with the whole repository, which comes in one request and from a single commit.
 * A failure ends the build: with a token it must never fall back to the sample in silence.
 */
async function download(token: string): Promise<string> {
  let response: Response;
  let tarball: Uint8Array;
  try {
    response = await fetch(
      `https://api.github.com/repos/${REPOSITORY}/tarball`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    tarball = new Uint8Array(await response.arrayBuffer());
  } catch (error) {
    // Only the code goes on: the message of the original error may quote the token.
    const { cause } = error as { cause?: { code?: string } };
    throw new Error(
      `Could not download gradear-dados: ${cause?.code ?? "network failure"}`,
    );
  }
  if (!response.ok) {
    const { status, headers } = response;
    const reset = Number(headers.get("x-ratelimit-reset")) * 1000;
    const limit =
      headers.get("x-ratelimit-remaining") === "0"
        ? `, the GitHub API limit is used up until ${new Date(reset).toISOString()}`
        : "";
    throw new Error(`Could not download gradear-dados: HTTP ${status}${limit}`);
  }
  const folder = mkdtempSync(join(tmpdir(), "gradear-dados-"));
  process.on("exit", () => rmSync(folder, { recursive: true, force: true }));
  const { status } = spawnSync("tar", ["-xzf", "-", "-C", folder], {
    input: tarball,
    // The build log gets our own error only: tar may quote more of the package than its paths.
    stdio: ["pipe", "ignore", "ignore"],
  });
  if (status !== 0) throw new Error("Could not unpack gradear-dados");
  checkPlainFiles(folder);
  // GitHub puts everything inside one folder, named after the commit.
  return join(folder, readdirSync(folder)[0]);
}

/** Ends the build when the package holds anything other than regular files and folders. */
function checkPlainFiles(root: string, folder = "") {
  const refusal =
    "gradear-dados has something other than regular files and folders";
  for (const name of readdirSync(join(root, folder))) {
    const path = join(folder, name);
    const entry = lstatSync(join(root, path));
    if (entry.isDirectory()) {
      checkPlainFiles(root, path);
    } else if (!entry.isFile()) {
      throw new Error(`${refusal}: ${JSON.stringify(path)}`);
    } else if (entry.nlink > 1) {
      // No path here: nothing tells the hard link from the file it repeats.
      throw new Error(`${refusal}: a hard link`);
    }
  }
}

function load({ path, sample }: { path: string; sample: string }) {
  return readFileSync(dir ? join(dir, path) : sample, "utf8");
}

/** The text of a file the data may not have yet, or null. The sample never has it. */
function loadOptional(path: string): string | null {
  if (!dir) return null;
  const file = join(dir, path);
  return existsSync(file) ? readFileSync(file, "utf8") : null;
}

/** The text of each offering file, in the order of their names. A failure ends the build. */
function loadOfferings(): string[] {
  if (!dir) return [readFileSync(OFFERING_SAMPLE, "utf8")];
  const folder = join(dir, OFFERING_DIR);
  return withBase(readdirSync(folder).filter(isOffering))
    .sort()
    .map((name) => readFileSync(join(folder, name), "utf8"));
}

/** The text of each curriculum file, or null while the data repository has no such folder. */
function loadCurricula(): Named[] | null {
  if (!dir) return readTexts(CURRICULUM_SAMPLE);
  const folder = join(dir, CURRICULUM_DIR);
  return existsSync(folder) ? readTexts(folder) : null;
}
type Named = { name: string; text: string };
function readTexts(folder: string): Named[] {
  return readdirSync(folder)
    .filter(isOffering)
    .sort()
    .map((name) => ({ name, text: readFileSync(join(folder, name), "utf8") }));
}

const CONFIDENCES = new Set(["official", "hours-match", "unconfirmed"]);
type CurriculumFile = {
  degree?: unknown;
  code?: unknown;
  confidence?: unknown;
  courses?: unknown;
  [field: string]: unknown;
};
/** This file is public: only the fields the screen reads leave the private repository. */
function publishCurriculum(file: CurriculumFile) {
  const { degree, code, confidence, courses } = file;
  const { effectiveFrom, minElectiveHours, minHoursPerTerm, maxHoursPerTerm } =
    file;
  return {
    degree,
    code,
    effectiveFrom,
    minElectiveHours,
    minHoursPerTerm,
    maxHoursPerTerm,
    ...(typeof confidence === "string" && CONFIDENCES.has(confidence)
      ? { confidence }
      : {}),
    courses: (courses as { code: string }[]).map((course) => ({
      ...course,
      unit: unitOf.get(course.code) ?? null,
    })),
  };
}

const ENOUGH_REVIEWS = 3;
function enoughAnswers(...counts: number[]) {
  return (
    counts.every((n) => Number.isInteger(n) && n >= 0) &&
    counts.reduce((sum, n) => sum + n, 0) >= ENOUGH_REVIEWS
  );
}

/** Some of the answers, at least one. */
function isShareOf(part: unknown, count: number): part is number {
  return Number.isInteger(part) && Number(part) >= 1 && Number(part) <= count;
}

type RawTrait = Record<string, number>;

function publishTrait(
  id: TraitId,
  raw: RawTrait,
  questionnaire: boolean,
): Trait | undefined {
  if (id === "classEnd") {
    const { onTime, early, late } = raw;
    return questionnaire && enoughAnswers(onTime, early, late)
      ? { onTime, early, late }
      : undefined;
  }
  if (id === "fairExams" || (questionnaire && id === "attendance")) {
    const { yes, partly, no } = raw;
    return questionnaire && enoughAnswers(yes, partly, no)
      ? { yes, partly, no }
      : undefined;
  }
  if (questionnaire && id !== "material" && id !== "tutor") return;
  const { yes, of } = raw;
  if (
    Number.isInteger(of) &&
    of >= ENOUGH_REVIEWS &&
    Number.isInteger(yes) &&
    yes >= (questionnaire ? 0 : 1) &&
    yes <= of
  )
    return { yes, of };
}

function publishTraits(traits: Review["traits"], source: unknown) {
  const known = TRAIT_IDS.flatMap((id) => {
    const raw = traits?.[id];
    const value = raw && publishTrait(id, raw, source === "questionnaire");
    return value ? [[id, value] as const] : [];
  });
  return known.length > 0 ? Object.fromEntries(known) : undefined;
}
type Review = Partial<
  Record<
    | "course"
    | "professor"
    | "count"
    | "teaching"
    | "recommend"
    | "difficulty"
    | "latest",
    unknown
  >
> & { counts?: Counts; withoutTranscript?: unknown } & {
  traits?: Record<string, RawTrait>;
};
type ReviewsFile = {
  schemaVersion: unknown;
  source: unknown;
  collectedAt: unknown;
  reviews: Review[];
};

const sample = !dir;
const files = loadOfferings().map((text) => JSON.parse(text));
if (files.length === 0) throw new Error(`No offering file in ${OFFERING_DIR}`);
const fullCatalog = JSON.parse(load(FILES.catalog));
const verifiedText = loadOptional(VERIFIED_CATALOG_PATH);
const verifiedCatalog =
  verifiedText !== null ? JSON.parse(verifiedText) : undefined;
const { offering, catalog } = publishCatalog(
  mergeOfferings(files.map(withFreshSeats)),
  fullCatalog,
  verifiedCatalog,
);
// Not a failure: until somebody places it, a new unit plays the band of Humanities (ADR 0060).
const silent = unitsWithoutBand(
  offering.courses.map(({ code }: { code: string }) => code),
);
if (silent.length > 0)
  console.warn(`Units without a band in bands.ts: ${silent.join(", ")}`);
// The unit of each course, to tell "not loaded yet" from "no section this term" (ADR 0030).
const unitOf = new Map<string, string>(
  (fullCatalog.components ?? []).flatMap(
    ({ code, unit }: { code: string; unit?: string }) =>
      unit ? [[code, unit] as const] : [],
  ),
);
for (const { code, unit } of verifiedCatalog?.components ?? []) {
  if (unit && !unitOf.has(code)) unitOf.set(code, unit);
}
const showReviews = sample || publishReviews;
// Turned off, the ratings are not even read; turned on, a source that is missing stops the build.
const reviewFiles: ReviewsFile[] = [];
for (const file of showReviews ? [FILES.undb, FILES.spreadsheet] : []) {
  reviewFiles.push(JSON.parse(load(file)));
}
if (showReviews) {
  const groups = loadOptional(GROUPS_PATH);
  if (groups !== null) reviewFiles.push(JSON.parse(groups));
  const questionnaire = loadOptional(QUESTIONNAIRE_PATH);
  if (questionnaire !== null) reviewFiles.push(JSON.parse(questionnaire));
  const avaliaunb = loadOptional(AVALIAUNB_PATH);
  if (avaliaunb !== null) reviewFiles.push(JSON.parse(avaliaunb));
}

// This file is public: only what the screen shows leaves the private repository.
type Taught = {
  code: string;
  sections: readonly { professors: readonly string[] }[];
};
const taught = new Set(
  offering.courses.flatMap(({ code, sections }: Taught) =>
    sections.flatMap(({ professors }) =>
      professors.map((name) => `${code}|${name}`),
    ),
  ),
);
const names = new Set([...taught].map((key) => String(key).split("|")[1]));
const reviews = reviewFiles.map(
  ({ schemaVersion, source, collectedAt, reviews }) => ({
    schemaVersion,
    source,
    collectedAt,
    reviews: reviews
      .filter(({ professor }) => names.has(String(professor)))
      .map(
        ({
          course,
          professor,
          count,
          counts,
          withoutTranscript,
          teaching,
          recommend,
          difficulty,
          latest,
          traits,
        }) => {
          // A mean of one or two people is not published, whatever the file says.
          const enough = (field: keyof Counts) =>
            Number(counts ? counts[field] : count) >= ENOUGH_REVIEWS;
          return {
            course,
            professor,
            count,
            counts: counts && {
              teaching: counts.teaching,
              recommend: counts.recommend,
              difficulty: counts.difficulty,
            },
            teaching: enough("teaching") ? teaching : null,
            recommend: enough("recommend") ? recommend : null,
            difficulty: enough("difficulty") ? difficulty : null,
            latest,
            traits: publishTraits(traits, source),
            withoutTranscript:
              source === "questionnaire" &&
              isShareOf(withoutTranscript, Number(count))
                ? withoutTranscript
                : undefined,
          };
        },
      ),
  }),
);
function loadLines(): Opinion[] {
  if (!publishReviews) return [];
  const text = loadOptional("data/reviews/lines.json");
  if (text === null) return [];
  const file = JSON.parse(text);
  if (
    file?.schemaVersion !== 1 ||
    !Array.isArray(file.lines) ||
    !/^\d{4}-\d{2}-\d{2}$/.test(file.collectedAt)
  )
    return [];
  return file.lines
    .filter(isApprovedLine)
    .map((line: Opinion & { kind: string }) => ({
      course: line.course,
      professor: line.professor,
      aspect: aspectOf(line),
      stance: STANCES.includes(line.stance) ? line.stance : "neutral",
      text: line.text,
      count: line.count,
      latest: line.latest,
      ...(line.source === "avaliaunb" && { source: line.source }),
    }));
}

/** Conduct comes from the kind of the sentence, which its wording was checked against. */
function aspectOf({ kind, aspect }: Opinion & { kind: string }): AspectId {
  if (kind === "conduct") return "conduct";
  const known = ASPECT_IDS.includes(aspect) && aspect !== "conduct";
  return known ? aspect : "general";
}

function isApprovedLine(line: Opinion & { kind: string }) {
  return (
    line != null &&
    typeof line.course === "string" &&
    /^[A-Z]{2,6}[0-9]{3,4}$/.test(line.course) &&
    typeof line.professor === "string" &&
    line.professor.trim() &&
    taught.has(`${line.course}|${line.professor}`) &&
    Number.isInteger(line.count) &&
    line.count >= 1 &&
    typeof line.text === "string" &&
    line.text.trim() &&
    [...line.text].length <= 160 &&
    /^\d{4}-(0[1-9]|1[0-2])$/.test(line.latest) &&
    (line.kind === "class" ||
      (line.kind === "conduct" &&
        (line.count === 1
          ? /^(?:Uma pessoa|Aluno) relata que /.test(line.text)
          : line.text.startsWith("Alunos relatam que "))))
  );
}

const offeredCourses = new Set(
  offering.courses.map(({ code }: Taught) => code),
);
const taughtNormalized = new Set(
  offering.courses.flatMap(({ code, sections }: Taught) =>
    sections.flatMap(({ professors }) =>
      professors.map((name) => `${code}|${normalizeName(name)}`),
    ),
  ),
);

function publishPassRate(input: unknown): PassRateRow | undefined {
  const row = input as Partial<PassRateRow> | null;
  if (typeof row?.course !== "string" || !offeredCourses.has(row.course)) {
    return;
  }
  const {
    course,
    professor,
    students,
    passed,
    withdrawn,
    usualSeats,
    provisional,
    source,
  } = row;
  if (
    typeof students !== "number" ||
    !Number.isSafeInteger(students) ||
    students < 1 ||
    typeof passed !== "number" ||
    !Number.isSafeInteger(passed) ||
    passed < 0 ||
    passed > students
  ) {
    return;
  }
  if (!isWithdrawn(withdrawn, students, passed)) return;
  if (source !== undefined && typeof source !== "string") return;
  const counted = withdrawn !== undefined && { withdrawn };
  if (professor === null) {
    if (provisional !== false) return;
    return {
      course,
      professor: null,
      students,
      passed,
      ...counted,
      provisional: false,
      ...(source && { source }),
    };
  }
  if (typeof professor !== "string") return;
  const normalized = normalizeName(professor);
  if (!normalized || !taughtNormalized.has(`${course}|${normalized}`)) return;
  if (provisional === false) {
    return {
      course,
      professor,
      students,
      passed,
      ...counted,
      provisional: false,
      ...(source && { source }),
    };
  }
  if (
    provisional !== true ||
    students < 5 ||
    typeof usualSeats !== "number" ||
    !Number.isFinite(usualSeats) ||
    usualSeats <= 0 ||
    students < 0.2 * usualSeats
  ) {
    return;
  }
  return {
    course,
    professor,
    students,
    passed,
    usualSeats,
    provisional: true,
    ...(source && { source }),
  };
}

function loadPassRates(): PassRatesFile | undefined {
  if (!showReviews) return undefined;
  const text = loadOptional(PASS_RATES_PATH);
  if (text === null) return undefined;
  const file = JSON.parse(text) as Partial<PassRatesFile> | null;
  if (
    file?.schemaVersion !== 1 ||
    typeof file.collectedAt !== "string" ||
    !file.collectedAt.trim() ||
    !Array.isArray(file.rates)
  ) {
    return undefined;
  }
  const percentages = percentagesIn(file).filter(({ course }) =>
    offeredCourses.has(course),
  );
  return {
    schemaVersion: 1,
    collectedAt: file.collectedAt,
    rates: file.rates.flatMap((row) => {
      const clean = publishPassRate(row);
      return clean ? [clean] : [];
    }),
    ...(percentages.length > 0 && { percentages }),
  };
}

const passRates = loadPassRates();

const data = {
  sample,
  reviewsPublished: showReviews,
  offering,
  catalog,
  reviews,
  ...(passRates && { passRates }),
  lines: loadLines(),
};
mkdirSync("public/data", { recursive: true });
const text = JSON.stringify(data);
const compressed = gzipSync(text, { level: 9 }).length;
checkSize(compressed);
writeFileSync("public/data/term.json", text);

// Diff against the December reference list, kept in its own small file so term.json keeps its
// format and weight (ADR 0064). Missing baseline warns and turns badges off; invalid stops build.
const baselineFile =
  process.env.GRADEAR_BASELINE_FILE ||
  (dir
    ? join(dir, "data/baseline", `${offering.term}.json`)
    : "data/sample/baseline.json");
let changes = emptyBaselineChanges(offering.term, offering.collectedAt);
if (existsSync(baselineFile)) {
  const baseline = parseBaseline(
    readFileSync(baselineFile, "utf8"),
    offering.term,
  );
  const parsedCatalog = readCatalog({ offering, catalog });
  const currentUnitDates = new Map<string, string>();
  for (const rawFile of files) {
    for (const course of rawFile.courses as readonly { code: string }[]) {
      const unit = parsedCatalog.courses.get(course.code)?.unit;
      if (!unit) continue;
      const prev = currentUnitDates.get(unit);
      if (!prev || rawFile.collectedAt > prev) {
        currentUnitDates.set(unit, rawFile.collectedAt);
      }
    }
  }
  changes = computeBaselineChanges(
    baseline,
    { offering: readOffering(offering), catalog: parsedCatalog },
    currentUnitDates,
  );
} else {
  console.warn(
    `No baseline file at ${baselineFile}: section change badges since December are off.`,
  );
}
const changesText = JSON.stringify(changes);
const changesCompressed = gzipSync(changesText, { level: 9 }).length;
writeFileSync("public/data/changes.json", changesText);

// The curricula have a file of their own, which the page only reads when the student opens the
// choice of the degree. Without the folder the build goes on and the screen says so.
const curriculaTexts = loadCurricula();
const curriculaFile = "public/data/curricula.json";
rmSync(curriculaFile, { force: true });
let curriculaNote = "no curricula in the data repository yet";
if (curriculaTexts) {
  const files = curriculaTexts.map(({ name, text }) => ({
    name,
    file: JSON.parse(text) as CurriculumFile,
  }));
  const isCurriculum = ({ degree, code, courses }: CurriculumFile) =>
    typeof degree === "string" &&
    typeof code === "string" &&
    Array.isArray(courses);
  const valid = files.filter(({ file }) => isCurriculum(file));
  for (const { name } of files.filter(({ file }) => !isCurriculum(file))) {
    console.log(`Left out of the curricula, not a curriculum: ${name}`);
  }
  if (valid.length > 0) {
    writeFileSync(
      curriculaFile,
      JSON.stringify({
        sample,
        curricula: valid.map(({ file }) => publishCurriculum(file)),
      }),
    );
  }
  curriculaNote = `${valid.length} curricula`;
}
console.log(
  `Data ready: ${sample ? "invented sample" : "gradear-dados"}, ${files.length} offering ${files.length === 1 ? "file" : "files"}, term.json ${(text.length / 1024).toFixed(0)} KB, ${(compressed / 1024).toFixed(0)} KB compressed, changes.json ${(changesCompressed / 1024).toFixed(2)} KB compressed (${Object.keys(changes.courses).length} changed), ${curriculaNote}`,
);
