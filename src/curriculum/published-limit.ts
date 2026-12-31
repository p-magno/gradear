import { readFileSync } from "node:fs";
import { readCurricula } from "./read";
import { wholeCredits } from "./credit-limit";

const FILE = "public/data/curricula.json";

/** Read the very file served by this build, only on the server. */
export function publishedLimit(
  read = () => readFileSync(FILE, "utf8"),
): number {
  let data;
  try {
    data = JSON.parse(read());
  } catch (cause) {
    throw new Error(`Cannot read ${FILE} for the semester credit limit`, {
      cause,
    });
  }
  let max = 0;
  for (const { maxHoursPerTerm } of readCurricula(data)) {
    max = Math.max(max, wholeCredits(maxHoursPerTerm) ?? 0);
  }
  if (!max) throw new Error(`No valid maxHoursPerTerm in ${FILE}`);
  return max;
}
