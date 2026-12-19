import { mkdirSync, readFileSync, writeFileSync } from "node:fs";
import { join } from "node:path";

// Puts the offering where the site serves it (ADR 0016), from the first source available:
//   GRADEAR_DATA_DIR    a local clone of gradear-dados
//   GRADEAR_DATA_TOKEN  a read-only token for the private repository
//   neither             the invented sample, which the screen labels as such
const REPOSITORY = "p-magno/gradear-dados";
const OFFERING = "data/offering/2027.1/fcte.json";

async function load(): Promise<{ sample: boolean; text: string }> {
  const { GRADEAR_DATA_DIR: dir, GRADEAR_DATA_TOKEN: token } = process.env;
  if (dir) {
    return { sample: false, text: readFileSync(join(dir, OFFERING), "utf8") };
  }
  if (token) {
    const response = await fetch(
      `https://api.github.com/repos/${REPOSITORY}/contents/${OFFERING}`,
      {
        headers: {
          Accept: "application/vnd.github.raw+json",
          Authorization: `Bearer ${token}`,
        },
      },
    );
    // A build with a token must never fall back to the sample in silence.
    if (!response.ok) {
      throw new Error(`Could not read the offering: HTTP ${response.status}`);
    }
    return { sample: false, text: await response.text() };
  }
  return {
    sample: true,
    text: readFileSync("data/sample/offering.json", "utf8"),
  };
}

const { sample, text } = await load();
mkdirSync("public/data", { recursive: true });
writeFileSync(
  "public/data/offering.json",
  JSON.stringify({ sample, offering: JSON.parse(text) }),
);
console.log(`Offering ready: ${sample ? "invented sample" : "gradear-dados"}`);
