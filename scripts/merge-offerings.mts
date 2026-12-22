/** One offering file of `gradear-dados`: the same format for every unit (ADR 0016). */
export interface OfferingFile {
  readonly schemaVersion: 1;
  readonly university: "unb";
  readonly term: string;
  readonly collectedAt: string;
  readonly courses: readonly OfferedCourse[];
}

interface Section {
  readonly id: string;
  readonly professors: readonly string[];
  readonly seats?: object | null;
  readonly [field: string]: unknown;
}

interface OfferedCourse {
  readonly code: string;
  readonly sections: readonly Section[];
  readonly [field: string]: unknown;
}

/**
 * From when on the seats of a file help: the result of the first enrollment. Before it they are
 * the numbers of the planning, and nobody has asked for a place yet (ADR 0038).
 */
const SEATS_FROM: Readonly<Record<string, string>> = { "2027.1": "2027-03-03" };

/** The seats with the day they were read, or null in every section when that day is too early. */
export function withFreshSeats(file: OfferingFile): OfferingFile {
  const from = SEATS_FROM[file.term];
  const fresh = from !== undefined && file.collectedAt >= from;
  return {
    ...file,
    courses: file.courses.map((course) => ({
      ...course,
      sections: course.sections.map((section) => ({
        ...section,
        seats:
          fresh && section.seats
            ? { ...section.seats, at: file.collectedAt }
            : null,
      })),
    })),
  };
}

/** Above this, the file waits for a split by unit instead of loading all at once. */
export const MAX_COMPRESSED_BYTES = 300 * 1024;

export function checkSize(compressedBytes: number) {
  if (compressedBytes > MAX_COMPRESSED_BYTES) {
    throw new Error(
      `public/data/term.json takes ${(compressedBytes / 1024).toFixed(0)} KB compressed, above the 300 KB limit: split the data by unit before publishing`,
    );
  }
}

/**
 * Joins the files of every unit into one. A course in two files gets the sections of both;
 * a section in two files stays as the newer file has it. The data are as old as the oldest file.
 */
export function mergeOfferings(files: readonly OfferingFile[]): OfferingFile {
  if (files.length === 0) throw new Error("No offering file to join");
  const [first] = files;
  const merged = new Map<
    string,
    { course: OfferedCourse; at: string; sections: Map<string, SectionAt> }
  >();
  type SectionAt = { section: Section; at: string };
  for (const { term, collectedAt, courses } of files) {
    if (term !== first.term) {
      throw new Error(`Files of different terms: ${first.term} and ${term}`);
    }
    for (const course of courses) {
      const known = merged.get(course.code) ?? {
        course,
        at: collectedAt,
        sections: new Map<string, SectionAt>(),
      };
      const hours = knownHours(known.course, course);
      if (collectedAt >= known.at) {
        known.course = course;
        known.at = collectedAt;
      }
      known.course = { ...known.course, hours };
      for (const section of course.sections) {
        const same = known.sections.get(section.id);
        if (!same || collectedAt >= same.at) {
          known.sections.set(section.id, { section, at: collectedAt });
        }
      }
      merged.set(course.code, known);
    }
  }
  return {
    ...first,
    collectedAt: files.map((file) => file.collectedAt).reduce(oldest),
    courses: [...merged.values()].map(({ course, sections }) => ({
      ...course,
      sections: [...sections.values()].map(({ section }) => section),
    })),
  };
}

function oldest(a: string, b: string): string {
  return b < a ? b : a;
}

/** The hours one file knows win over a null in the other; two different ones stop the build. */
function knownHours(a: OfferedCourse, b: OfferedCourse): unknown {
  if (a.hours === null || a.hours === undefined) return b.hours;
  if (b.hours === null || b.hours === undefined || a.hours === b.hours) {
    return a.hours;
  }
  throw new Error(
    `Course ${a.code} has ${a.hours} hours in one file and ${b.hours} in another`,
  );
}
