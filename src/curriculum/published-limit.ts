import { readFileSync } from "node:fs";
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
  let max = -1;
  if (Array.isArray(data?.curricula)) {
    for (const entry of data.curricula) {
      max = Math.max(max, wholeCredits(entry?.maxHoursPerTerm) ?? -1);
    }
  }
  if (max < 0) throw new Error(`No valid maxHoursPerTerm in ${FILE}`);
  return max;
}
