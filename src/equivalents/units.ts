/** Whether the data have the Sections of a course's unit (ADR 0030): only some units are loaded. */
export type Coverage = "loaded" | "not-loaded" | "unknown";

/** The units that have at least one course in the offering. */
export function loadedUnits(offering: {
  readonly courses: readonly { readonly unit?: string | null }[];
}): Set<string> {
  return new Set(offering.courses.flatMap(({ unit }) => (unit ? [unit] : [])));
}

/**
 * A course with no Section is "without a section" only when its unit is loaded; of an unloaded
 * unit it is "not loaded yet", and with no unit known we do not know.
 */
export function coverageOf(
  unit: string | null | undefined,
  loaded: ReadonlySet<string>,
): Coverage {
  if (!unit) return "unknown";
  return loaded.has(unit) ? "loaded" : "not-loaded";
}

const SMALL = new Set(["de", "da", "do", "e", "em", "dos", "das"]);
const BODY = /^(INSTITUTO|DEPARTAMENTO|FACULDADE) (?:(?:DE|DA|DO) )?/;

/** "INSTITUTO DE FÍSICA" as "Física", for a sentence. */
export function unitLabel(unit: string): string {
  const short = BODY.test(unit) ? unit.replace(BODY, "") : unit;
  return short
    .toLowerCase()
    .split(" ")
    .map((word, i) =>
      i > 0 && SMALL.has(word)
        ? word
        : word.charAt(0).toUpperCase() + word.slice(1),
    )
    .join(" ");
}
