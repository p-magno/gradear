/** A public file made up for one case: by code, what the course has. */
export interface Listed {
  readonly name?: string;
  /** Null is a course the catalogue does not know. */
  readonly unit?: string | null;
  readonly hours?: number | null;
  readonly equivalents?: readonly (readonly string[])[];
  /** By id: the time as SIGAA writes it, or the fields that matter. */
  readonly sections: Readonly<Record<string, string | object>>;
}

const DAY = "2026-12-19";

/** The offering as `term.json` brings it. */
export function rawList(
  courses: Readonly<Record<string, Listed>>,
  collectedAt = DAY,
  term = "2027.1",
) {
  return {
    schemaVersion: 1,
    university: "unb",
    term,
    collectedAt,
    courses: Object.entries(courses).map(
      ([
        code,
        {
          name = `NOME ${code}`,
          unit = "FCTE",
          hours = 60,
          equivalents = [],
          sections,
        },
      ]) => ({
        code,
        name,
        hours,
        unit,
        equivalents,
        prerequisites: [],
        sections: Object.entries(sections).map(([id, about]) => ({
          id,
          professors: [],
          campus: "gama",
          room: null,
          seats: null,
          ...(typeof about === "string" ? { meetingTimes: about } : about),
        })),
      }),
    ),
  };
}

/** The whole public file, with what the catalogue says of courses nobody offers. */
export function rawTerm(
  offering: ReturnType<typeof rawList>,
  missing: Readonly<
    Record<string, { unit?: string; equivalents?: readonly string[][] }>
  > = {},
) {
  return {
    sample: false,
    reviewsPublished: true,
    offering,
    catalog: {
      source: null,
      courses: Object.fromEntries(
        Object.entries(missing).map(([code, about]) => [
          code,
          {
            name: `NOME ${code}`,
            unit: "FCTE",
            equivalents: [],
            prerequisites: [],
            ...about,
          },
        ]),
      ),
    },
    reviews: [],
    lines: [],
  };
}
