import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  rmSync,
  writeFileSync,
} from "node:fs";
import { join } from "node:path";
import { gzipSync } from "node:zlib";
import {
  checkSize,
  mergeOfferings,
  withFreshSeats,
} from "./merge-offerings.mts";
import { publishCatalog } from "./publish-catalog.mts";
import {
  isWithdrawn,
  type PassRateRow,
  type PassRatesFile,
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

// Puts the data where the site serves them (ADR 0016), from the first source available:
//   GRADEAR_DATA_DIR    a local clone of gradear-dados
//   GRADEAR_DATA_TOKEN  a read-only token for the private repository
//   neither             the invented sample, which the screen labels as such
const REPOSITORY = "p-magno/gradear-dados";
const FILES = {
  // Over 1 MB, so the contents API only gives it with the raw media type, the one `get` uses.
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
const RAW = "application/vnd.github.raw+json";
const { GRADEAR_DATA_DIR: dir, GRADEAR_DATA_TOKEN: token } = process.env;
// Professor ratings stay off the public site until the owner turns them on (ADR 0028).
const publishReviews = process.env.GRADEAR_PUBLISH_REVIEWS === "1";

async function request(path: string, accept: string) {
  const response = await fetch(
    `https://api.github.com/repos/${REPOSITORY}/contents/${path}`,
    { headers: { Accept: accept, Authorization: `Bearer ${token}` } },
  );
  return response;
}

async function get(path: string, accept: string) {
  const response = await request(path, accept);
  // A build with a token must never fall back to the sample in silence.
  if (!response.ok) {
    throw new Error(`Could not read ${path}: HTTP ${response.status}`);
  }
  return response;
}

async function load({ path, sample }: { path: string; sample: string }) {
  if (dir) return readFileSync(join(dir, path), "utf8");
  if (!token) return readFileSync(sample, "utf8");
  return (await get(path, RAW)).text();
}

/** The text of a file the data may not have yet, or null. The sample never has it. */
async function loadOptional(path: string): Promise<string | null> {
  if (dir) {
    const file = join(dir, path);
    return existsSync(file) ? readFileSync(file, "utf8") : null;
  }
  if (!token) return null;
  const response = await request(path, RAW);
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(`Could not read ${path}: HTTP ${response.status}`);
  }
  return response.text();
}

/** The text of each offering file, in the order of their names. A failure ends the build. */
async function loadOfferings(): Promise<string[]> {
  if (dir) {
    const names = withBase(
      readdirSync(join(dir, OFFERING_DIR)).filter(isOffering),
    );
    return names
      .sort()
      .map((name) => readFileSync(join(dir, OFFERING_DIR, name), "utf8"));
  }
  if (!token) return [readFileSync(OFFERING_SAMPLE, "utf8")];
  const listing = (await (
    await get(OFFERING_DIR, "application/vnd.github+json")
  ).json()) as { name: string; type: string }[];
  const names = withBase(
    listing
      .filter(({ type, name }) => type === "file" && isOffering(name))
      .map(({ name }) => name),
  ).sort();
  const texts: string[] = [];
  for (const name of names) {
    const response = await get(`${OFFERING_DIR}/${name}`, RAW);
    texts.push(await response.text());
  }
  return texts;
}

/** The text of each curriculum file, or null while the data repository has no such folder. */
async function loadCurricula(): Promise<Named[] | null> {
  if (dir) {
    const folder = join(dir, CURRICULUM_DIR);
    return existsSync(folder) ? readTexts(folder) : null;
  }
  if (!token) return readTexts(CURRICULUM_SAMPLE);
  const response = await fetch(
    `https://api.github.com/repos/${REPOSITORY}/contents/${CURRICULUM_DIR}`,
    {
      headers: {
        Accept: "application/vnd.github+json",
        Authorization: `Bearer ${token}`,
      },
    },
  );
  if (response.status === 404) return null;
  if (!response.ok) {
    throw new Error(
      `Could not read ${CURRICULUM_DIR}: HTTP ${response.status}`,
    );
  }
  const listing = (await response.json()) as { name: string; type: string }[];
  const texts: Named[] = [];
  for (const { name } of listing
    .filter(({ type, name }) => type === "file" && isOffering(name))
    .sort((a, b) => a.name.localeCompare(b.name))) {
    texts.push({
      name,
      text: await (await get(`${CURRICULUM_DIR}/${name}`, RAW)).text(),
    });
  }
  return texts;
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
> & { counts?: Counts } & {
  traits?: Record<string, RawTrait>;
};
type ReviewsFile = {
  schemaVersion: unknown;
  source: unknown;
  collectedAt: unknown;
  reviews: Review[];
};

const sample = !dir && !token;
const files = (await loadOfferings()).map((text) => JSON.parse(text));
if (files.length === 0) throw new Error(`No offering file in ${OFFERING_DIR}`);
const fullCatalog = JSON.parse(await load(FILES.catalog));
const verifiedText = await loadOptional(VERIFIED_CATALOG_PATH);
const verifiedCatalog =
  verifiedText !== null ? JSON.parse(verifiedText) : undefined;
const { offering, catalog } = publishCatalog(
  mergeOfferings(files.map(withFreshSeats)),
  fullCatalog,
  verifiedCatalog,
);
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
  reviewFiles.push(JSON.parse(await load(file)));
}
if (showReviews) {
  const groups = await loadOptional(GROUPS_PATH);
  if (groups !== null) reviewFiles.push(JSON.parse(groups));
  const questionnaire = await loadOptional(QUESTIONNAIRE_PATH);
  if (questionnaire !== null) reviewFiles.push(JSON.parse(questionnaire));
  const avaliaunb = await loadOptional(AVALIAUNB_PATH);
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
          };
        },
      ),
  }),
);
async function loadLines(): Promise<Opinion[]> {
  if (!publishReviews) return [];
  const text = await loadOptional("data/reviews/lines.json");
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

async function loadPassRates(): Promise<PassRatesFile | undefined> {
  if (!showReviews) return undefined;
  const text = await loadOptional(PASS_RATES_PATH);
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
  return {
    schemaVersion: 1,
    collectedAt: file.collectedAt,
    rates: file.rates.flatMap((row) => {
      const clean = publishPassRate(row);
      return clean ? [clean] : [];
    }),
  };
}

const passRates = await loadPassRates();

const data = {
  sample,
  reviewsPublished: showReviews,
  offering,
  catalog,
  reviews,
  ...(passRates && { passRates }),
  lines: await loadLines(),
};
mkdirSync("public/data", { recursive: true });
const text = JSON.stringify(data);
const compressed = gzipSync(text, { level: 9 }).length;
checkSize(compressed);
writeFileSync("public/data/term.json", text);

// The curricula have a file of their own, which the page only reads when the student opens the
// choice of the degree. Without the folder the build goes on and the screen says so.
const curriculaTexts = await loadCurricula();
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
  `Data ready: ${sample ? "invented sample" : "gradear-dados"}, ${files.length} offering ${files.length === 1 ? "file" : "files"}, term.json ${(text.length / 1024).toFixed(0)} KB, ${(compressed / 1024).toFixed(0)} KB compressed, ${curriculaNote}`,
);
