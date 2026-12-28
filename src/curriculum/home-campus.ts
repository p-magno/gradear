import { KNOWN_CAMPUSES } from "../adapters/unb/campus";
import type { Curriculum } from "./read";

/** A campus with at least this share of the courses of the first one is home too. */
const NEAR = 2 / 3;

interface Offered {
  readonly sections: readonly { readonly campus: string }[];
}

/**
 * Where a degree is given, read from the offering: the data of UnB does not name the campus of a
 * degree. Each course counts once per campus, or one with twenty sections would decide alone. Two
 * campuses close to each other are both home (Gestão de Agronegócios). None when nothing tells.
 */
export function homeCampusesOf(
  {
    courses,
  }: {
    courses: readonly Pick<
      Curriculum["courses"][number],
      "code" | "mandatory"
    >[];
  },
  offered: ReadonlyMap<string, Offered>,
): string[] {
  for (const mandatory of [true, false]) {
    const given = courses
      .filter((course) => course.mandatory === mandatory)
      .map(({ code }) => offered.get(code)?.sections ?? []);
    const count = (campus: string) =>
      given.filter((sections) => sections.some((s) => s.campus === campus))
        .length;
    const most = Math.max(...KNOWN_CAMPUSES.map(count));
    if (most > 0) return KNOWN_CAMPUSES.filter((c) => count(c) >= most * NEAR);
  }
  return [];
}
