import { readFileSync } from "node:fs";

export interface Group {
  readonly name: string;
  readonly floor: number;
  readonly prefixes: readonly string[];
}

export interface GroupResult {
  readonly name: string;
  readonly floor: number;
  readonly score: number | null;
  readonly counted: number;
  readonly survivors: readonly string[];
  readonly passed: boolean;
}

interface Mutant {
  readonly status: string;
  readonly mutatorName: string;
  readonly location: { readonly start: { readonly line: number } };
}

export interface Report {
  readonly files: Record<string, { readonly mutants: readonly Mutant[] }>;
}

/** Domain modules (ADR 0015 and the quality pipeline); everything else is the "rest". */
export const DOMAIN_FLOOR = 85;
export const REST_FLOOR = 80;
const DOMAIN_PREFIXES = ["src/engine/", "src/criteria/"] as const;

const DETECTED = new Set(["Killed", "Timeout"]);
const MISSED = new Set(["Survived", "NoCoverage"]);

export function evaluate(report: Report): GroupResult[] {
  const groups = [
    { name: "domain (src/engine, src/criteria)", floor: DOMAIN_FLOOR },
    { name: "rest of src", floor: REST_FLOOR },
  ].map((group, index) => ({ ...group, domain: index === 0 }));

  return groups.map(({ name, floor, domain }) => {
    let detected = 0;
    let missed = 0;
    const survivors: string[] = [];
    for (const [file, { mutants }] of Object.entries(report.files)) {
      const path = file.replaceAll("\\", "/");
      const isDomain = DOMAIN_PREFIXES.some((prefix) =>
        path.startsWith(prefix),
      );
      if (isDomain !== domain) continue;
      for (const mutant of mutants) {
        if (DETECTED.has(mutant.status)) detected++;
        else if (MISSED.has(mutant.status)) {
          missed++;
          survivors.push(
            `${path}:${mutant.location.start.line} ${mutant.mutatorName} (${mutant.status})`,
          );
        }
      }
    }
    const counted = detected + missed;
    const score = counted === 0 ? null : (detected / counted) * 100;
    // A group with no mutants (src/criteria does not exist yet) has nothing to measure.
    return {
      name,
      floor,
      score,
      counted,
      survivors,
      passed: score === null || score >= floor,
    };
  });
}

export function format(results: readonly GroupResult[]): string {
  const rows = results.map(
    (r) =>
      `| ${r.name} | ${r.score === null ? "no mutants" : `${r.score.toFixed(2)}%`} | ${r.floor}% | ${r.counted} | ${r.passed ? "pass" : "FAIL"} |`,
  );
  const survivors = results.flatMap((r) => r.survivors);
  return [
    "| Group | Score | Floor | Mutants | Result |",
    "| --- | --- | --- | --- | --- |",
    ...rows,
    "",
    `Surviving mutants (${survivors.length}):`,
    ...survivors.map((s) => `- ${s}`),
  ].join("\n");
}

function main(path: string): number {
  const report = JSON.parse(readFileSync(path, "utf8")) as Report;
  const results = evaluate(report);
  if (results.every((r) => r.score === null)) {
    console.error(
      `No mutants found in ${path}: the run did not measure anything.`,
    );
    return 1;
  }
  console.log(format(results));
  return results.every((r) => r.passed) ? 0 : 1;
}

if (import.meta.main) {
  process.exit(main(process.argv[2] ?? "reports/mutation/mutation.json"));
}
