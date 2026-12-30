import "./resolve-ts.mts";
import {
  existsSync,
  mkdirSync,
  readdirSync,
  readFileSync,
  writeFileSync,
} from "node:fs";
import { dirname, join } from "node:path";
import { mergeOfferings } from "./merge-offerings.mts";
import { publishCatalog } from "./publish-catalog.mts";

const { readCatalog } = await import("../src/adapters/unb/catalog.ts");
const { buildBaseline } = await import("../src/news/baseline-changes.ts");

const isOffering = (name: string) =>
  name.endsWith(".json") && !name.endsWith(".rejected.json");

function arg(name: string): string | undefined {
  const index = process.argv.indexOf(name);
  return index >= 0 ? process.argv[index + 1] : undefined;
}

const dataDir = arg("--data-dir") ?? process.env.GRADEAR_DATA_DIR;
const term = arg("--term") ?? "2027.1";
const out = arg("--out");

if (!dataDir || !out) {
  console.error(
    "Usage: node scripts/write-baseline.mts --data-dir <gradear-dados> --out <path> [--term 2027.1]",
  );
  process.exit(1);
}

const offeringDir = join(dataDir, "data/offering", term);
const fileNames = readdirSync(offeringDir).filter(isOffering).sort();
if (fileNames.length === 0) {
  throw new Error(`No offering files in ${offeringDir}`);
}

const offeringFiles = fileNames.map((name) =>
  JSON.parse(readFileSync(join(offeringDir, name), "utf8")),
);
const fullCatalog = JSON.parse(
  readFileSync(join(dataDir, "data/catalog/components.json"), "utf8"),
);
const verifiedPath = join(dataDir, "data/catalog/verified.json");
const verifiedCatalog = existsSync(verifiedPath)
  ? JSON.parse(readFileSync(verifiedPath, "utf8"))
  : undefined;

const merged = mergeOfferings(offeringFiles);
const published = publishCatalog(merged, fullCatalog, verifiedCatalog);
const catalog = readCatalog(published);
const baseline = buildBaseline(merged, catalog, offeringFiles);

mkdirSync(dirname(out), { recursive: true });
writeFileSync(out, JSON.stringify(baseline));

const totalSections = Object.values(baseline.courses).reduce(
  (sum, c) => sum + Object.keys(c.sections).length,
  0,
);
console.log(
  `Baseline written: ${out} (${fileNames.length} offering files, ${Object.keys(baseline.units).length} catalog units, ${Object.keys(baseline.courses).length} courses, ${totalSections} sections)`,
);
