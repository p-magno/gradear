/** One component of `data/catalog/components.json` in `gradear-dados`; lists are alternatives. */
type Alternatives = string[][] | null;
interface Component {
  code: string;
  name: string;
  unit: string;
  equivalents: Alternatives;
  prerequisites: Alternatives;
}
interface CatalogFile {
  schemaVersion: 1;
  university: "unb";
  source: Record<string, unknown>;
  components: Component[];
}
interface Offered {
  readonly code: string;
}

function isCatalog(json: unknown): json is CatalogFile {
  const file = json as Partial<CatalogFile> | null;
  return (
    file?.schemaVersion === 1 &&
    file.university === "unb" &&
    typeof file.source === "object" &&
    Array.isArray(file.components)
  );
}

/** Every code an alternatives list cites; null (unknown) cites nothing. */
function cited(list: unknown): string[] {
  return Array.isArray(list) ? list.flat() : [];
}

/**
 * What the public file keeps of the catalogue (ADR 0031). Each offered course gets its unit,
 * equivalents and prerequisites exactly as published: `X.equivalents = [[Y]]` means that taking
 * Y fulfils X, never the other way round, and nothing is chained. A course the catalogue does
 * not have is unknown (null), not "without equivalents". The courses the offered ones cite
 * and that nobody offers go in `catalog`, with their name and unit, so that "Y has no
 * section this term" can be told from "Y is unknown".
 */
export function publishCatalog<
  Course extends Offered,
  Offering extends { readonly courses: readonly Course[] },
>(offering: Offering, catalogFile: unknown) {
  if (!isCatalog(catalogFile)) {
    throw new Error("This is not a UnB catalog file of version 1");
  }
  const known = new Map<string, Component>();
  for (const component of catalogFile.components) {
    if (known.has(component.code)) {
      throw new Error(`Course ${component.code} is twice in the catalog`);
    }
    known.set(component.code, component);
  }
  const offered = new Set(offering.courses.map(({ code }) => code));
  const courses = offering.courses.map((course) => {
    const entry = known.get(course.code);
    return entry
      ? {
          ...course,
          unit: entry.unit,
          equivalents: entry.equivalents,
          prerequisites: entry.prerequisites,
        }
      : { ...course, equivalents: null, prerequisites: null };
  });
  const named: Record<string, { name: string; unit: string }> = {};
  for (const course of courses) {
    for (const code of [
      ...cited(course.equivalents),
      ...cited(course.prerequisites),
    ]) {
      const entry = known.get(code);
      if (entry && !offered.has(code)) {
        named[code] = { name: entry.name, unit: entry.unit };
      }
    }
  }
  return {
    offering: { ...offering, courses },
    catalog: { source: catalogFile.source, courses: named },
  };
}
