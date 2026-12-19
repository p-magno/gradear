import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Puts the data where the site serves them (ADR 0016), from the first source available:
//   GRADEAR_DATA_DIR    a local clone of gradear-dados
//   GRADEAR_DATA_TOKEN  a read-only token for the private repository
//   neither             the invented sample, which the screen labels as such
const REPOSITORY = "p-magno/gradear-dados";
const FILES = {
  offering: {
    path: "data/offering/2027.1/fcte.json",
    sample: "data/sample/offering.json",
  },
  undb: {
    path: "data/reviews/undb.json",
    sample: "data/sample/reviews-undb.json",
  },
};
const { GRADEAR_DATA_DIR: dir, GRADEAR_DATA_TOKEN: token } = process.env;
// Professor ratings stay off the public site until the owner turns them on (ADR 0028).
const publishReviews = process.env.GRADEAR_PUBLISH_REVIEWS === "1";

async function load({ path, sample }: { path: string; sample: string }) {
  if (dir) return readFileSync(join(dir, path), "utf8");
  if (!token) return readFileSync(sample, "utf8");
  const response = await fetch(
    `https://api.github.com/repos/${REPOSITORY}/contents/${path}`,
    {
      headers: {
        Accept: "application/vnd.github.raw+json",
        Authorization: `Bearer ${token}`,
      },
    },
  );
  // A build with a token must never fall back to the sample in silence.
  if (!response.ok) {
    throw new Error(`Could not read ${path}: HTTP ${response.status}`);
  }
  return response.text();
}

const sample = !dir && !token;
const offering = JSON.parse(await load(FILES.offering));
const undb = JSON.parse(await load(FILES.undb));

// This file is public: only what the screen shows leaves the private repository.
type Taught = { code: string; sections: { professors: string[] }[] };
const taught = new Set(
  offering.courses.flatMap(({ code, sections }: Taught) =>
    sections.flatMap(({ professors }) =>
      professors.map((name) => `${code}|${name}`),
    ),
  ),
);
const names = new Set([...taught].map((key) => String(key).split("|")[1]));
type Review = Record<
  "course" | "professor" | "count" | "teaching" | "recommend" | "difficulty",
  unknown
>;
const reviews = (sample || publishReviews ? undb.reviews : [])
  .filter(({ professor }: Review) => names.has(String(professor)))
  .map(
    ({
      course,
      professor,
      count,
      teaching,
      recommend,
      difficulty,
    }: Review) => ({
      course,
      professor,
      count,
      teaching,
      recommend,
      difficulty,
    }),
  );
const { schemaVersion, source, collectedAt } = undb;
const data = {
  sample,
  reviewsPublished: sample || publishReviews,
  offering,
  reviews: [{ schemaVersion, source, collectedAt, reviews }],
};
mkdirSync("public/data", { recursive: true });
writeFileSync("public/data/term.json", JSON.stringify(data));
console.log(`Data ready: ${sample ? "invented sample" : "gradear-dados"}`);
