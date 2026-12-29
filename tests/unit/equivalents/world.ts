import type {
  Alternatives,
  Catalog,
  CatalogCourse,
} from "../../../src/adapters/unb/catalog";
import type {
  OfferedCourse,
  Offering,
} from "../../../src/adapters/unb/offering";
import type { Section } from "../../../src/engine/section";
import { weekOf } from "../../../src/engine/week-mask";

const meeting = { day: 1, block: 0, starts: "08:00", ends: "08:55" };

export function section(course: string, id: string, campus = "gama"): Section {
  return {
    course,
    id: `${course}-${id}`,
    campus,
    meetings: [{ ...meeting, day: Number(id) % 5 }],
    week: weekOf([{ ...meeting, day: Number(id) % 5 }]),
    professors: [],
    room: null,
    seats: null,
  };
}

export interface Spec {
  readonly code: string;
  readonly equivalents?: Alternatives;
  readonly prerequisites?: Alternatives;
  /** Campus of each section; none means nobody offers it this term. */
  readonly sections?: readonly string[];
  readonly credits?: number;
}

/** A catalogue and an offering from short descriptions. */
export function worldOf(...specs: Spec[]): {
  catalog: Catalog;
  offering: Offering;
} {
  const courses = new Map<string, CatalogCourse>(
    specs.map(({ code, equivalents = [], prerequisites = [] }) => [
      code,
      {
        code,
        name: `Name ${code}`,
        unit: `Unit ${code}`,
        equivalents,
        prerequisites,
      },
    ]),
  );
  const offered: OfferedCourse[] = specs
    .filter(({ sections = [] }) => sections.length > 0)
    .map(({ code, sections = [], credits = 4 }) => ({
      code,
      name: `Name ${code}`,
      credits,
      sections: sections.map((campus, i) =>
        section(code, String(i + 1), campus),
      ),
    }));
  return {
    catalog: { source: null, courses },
    offering: {
      term: "2027.1",
      collectedAt: "2026-12-19",
      courses: offered,
      skipped: [],
      unplaced: {},
    },
  };
}
