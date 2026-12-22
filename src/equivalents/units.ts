/** Whether the data have the Sections of a course's unit (ADR 0030): only some units are loaded. */
export type Coverage = "loaded" | "not-loaded" | "unknown";

/** The units that have at least one course in the offering. */
export function loadedUnits(offering: {
  readonly courses: readonly { readonly unit?: string | null }[];
}): Set<string> {
  return new Set(offering.courses.flatMap(({ unit }) => (unit ? [unit] : [])));
}

/**
 * The units with a course in the offering, told by the Curricula: the public offering itself does
 * not say which unit gives a course.
 */
export function unitsInCurricula(
  curricula: readonly {
    readonly courses: readonly {
      readonly code: string;
      readonly unit?: string | null;
    }[];
  }[],
  offered: { has(code: string): boolean },
): Set<string> {
  const units = new Set<string>();
  for (const { courses } of curricula) {
    for (const { code, unit } of courses) {
      if (unit && !units.has(unit) && offered.has(code)) units.add(unit);
    }
  }
  return units;
}

/**
 * A course with no Section is "without a section" only when its unit is loaded; of an unloaded
 * unit it is "not loaded yet", and with no unit known we do not know.
 */
export function coverageOf(
  unit: string | null | undefined,
  loaded: ReadonlySet<string>,
): Coverage {
  // With no unit told for the whole offering, nothing says what is missing from it.
  if (!unit || loaded.size === 0) return "unknown";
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
