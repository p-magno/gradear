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
const data = {
  sample,
  offering: JSON.parse(await load(FILES.offering)),
  reviews: [JSON.parse(await load(FILES.undb))],
};
mkdirSync("public/data", { recursive: true });
writeFileSync("public/data/term.json", JSON.stringify(data));
console.log(`Data ready: ${sample ? "invented sample" : "gradear-dados"}`);
