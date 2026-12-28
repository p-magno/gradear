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
interface VerifiedSource {
  title: string;
  publisher: string;
  url: string;
}
interface VerifiedComponent {
  code: string;
  name: string;
  unit: string;
  equivalents: string[][];
  /** Absent when nobody read them: unknown is never "none". */
  prerequisites?: string[][];
  checkedAt: string;
}
interface VerifiedFile {
  schemaVersion: 1;
  university: "unb";
  source: VerifiedSource;
  components: VerifiedComponent[];
}
interface Offered {
  readonly code: string;
}

const COURSE_CODE = /^[A-Z]{2,6}\d{3,4}$/;

const isText = (value: unknown): value is string =>
  typeof value === "string" && value.trim().length > 0;

const isCourseCode = (value: unknown): value is string =>
  typeof value === "string" && COURSE_CODE.test(value);

function isAlternativesList(value: unknown): value is string[][] {
  return (
    Array.isArray(value) &&
    value.every(
      (item) =>
        Array.isArray(item) && item.length > 0 && item.every(isCourseCode),
    )
  );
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

function isVerifiedSource(value: unknown): value is VerifiedSource {
  const source = value as Partial<VerifiedSource> | null;
  return (
    source !== null &&
    typeof source === "object" &&
    isText(source.title) &&
    isText(source.publisher) &&
    isText(source.url) &&
    source.url.startsWith("https://")
  );
}

function isVerifiedComponent(value: unknown): value is VerifiedComponent {
  const item = value as Partial<VerifiedComponent> | null;
  return (
    item !== null &&
    typeof item === "object" &&
    isCourseCode(item.code) &&
    isText(item.name) &&
    typeof item.unit === "string" &&
    isAlternativesList(item.equivalents) &&
    (item.prerequisites === undefined ||
      isAlternativesList(item.prerequisites)) &&
    typeof item.checkedAt === "string" &&
    /^\d{4}-\d{2}-\d{2}$/.test(item.checkedAt)
  );
}

function isVerified(json: unknown): json is VerifiedFile {
  const file = json as Partial<VerifiedFile> | null;
  return (
    file?.schemaVersion === 1 &&
    file.university === "unb" &&
    isVerifiedSource(file.source) &&
    Array.isArray(file.components) &&
    file.components.length >= 1 &&
    file.components.every(isVerifiedComponent)
  );
}

/** Every code an alternatives list cites; null (unknown) cites nothing. */
function cited(list: unknown): string[] {
  return Array.isArray(list) ? list.flat() : [];
}

function applyVerified(
  known: Map<string, Component>,
  verified: VerifiedFile,
): VerifiedSource & { checkedAt: string; count: number } {
  const seen = new Set<string>();
  let checkedAt = "";
  for (const item of verified.components) {
    if (seen.has(item.code)) {
      throw new Error(`Course ${item.code} is twice in the verified catalog`);
    }
    seen.add(item.code);
    if (item.checkedAt > checkedAt) checkedAt = item.checkedAt;
    const existing = known.get(item.code);
    known.set(
      item.code,
      existing
        ? {
            ...existing,
            equivalents: item.equivalents,
            prerequisites: item.prerequisites ?? existing.prerequisites,
          }
        : {
            code: item.code,
            name: item.name,
            unit: item.unit,
            equivalents: item.equivalents,
            prerequisites: item.prerequisites ?? null,
          },
    );
  }
  return {
    title: verified.source.title,
    publisher: verified.source.publisher,
    url: verified.source.url,
    checkedAt,
    count: verified.components.length,
  };
}

/**
 * What the public file keeps of the catalogue (ADR 0031, ADR 0036). Each offered course gets its
 * unit, equivalents and prerequisites exactly as published: `X.equivalents = [[Y]]` means that
 * taking Y fulfils X, never the other way round, and nothing is chained. A course the catalogue
 * does not have is unknown (null), not "without equivalents". An optional SIGAA verified overlay
 * replaces `equivalents` for the courses checked by hand, and `prerequisites` where they were read.
 * Those courses, and only those, also say when: `equivalencesCheckedAt`.
 */
export function publishCatalog<
  Course extends Offered,
  Offering extends { readonly courses: readonly Course[] },
>(offering: Offering, catalogFile: unknown, verifiedFile?: unknown) {
  if (!isCatalog(catalogFile)) {
    throw new Error("This is not a UnB catalog file of version 1");
  }
  if (verifiedFile !== undefined && !isVerified(verifiedFile)) {
    throw new Error("This is not a UnB verified catalog file of version 1");
  }
  const verified = verifiedFile;
  const known = new Map<string, Component>();
  for (const component of catalogFile.components) {
    if (known.has(component.code)) {
      throw new Error(`Course ${component.code} is twice in the catalog`);
    }
    known.set(component.code, component);
  }
  const verifiedMeta = verified ? applyVerified(known, verified) : undefined;
  const offered = new Set(offering.courses.map(({ code }) => code));
  const checkedAt = new Map(
    verified?.components.map((item) => [item.code, item.checkedAt]),
  );
  const checked = (code: string) => {
    const day = checkedAt.get(code);
    return day ? { equivalencesCheckedAt: day } : {};
  };
  const courses = offering.courses.map((course) => {
    const entry = known.get(course.code);
    return entry
      ? {
          ...course,
          unit: entry.unit,
          equivalents: entry.equivalents,
          prerequisites: entry.prerequisites,
          ...checked(course.code),
        }
      : { ...course, equivalents: null, prerequisites: null };
  });
  const named: Record<string, Record<string, unknown>> = {};
  const name = (code: string) => {
    const entry = known.get(code);
    if (entry && !offered.has(code)) {
      named[code] = {
        ...named[code],
        name: entry.name,
        unit: entry.unit,
        prerequisites: entry.prerequisites,
      };
    }
  };
  for (const course of courses) {
    for (const code of [
      ...cited(course.equivalents),
      ...cited(course.prerequisites),
    ]) {
      name(code);
    }
  }
  // A course nobody offers may still be pending for a student who passed its equivalent, and
  // the build does not know the transcript: its equivalences go in too, as published.
  for (const entry of known.values()) {
    const list = entry.equivalents;
    if (offered.has(entry.code) || !list || list.length === 0) continue;
    if (!list.flat().some((code) => known.has(code))) continue;
    name(entry.code);
    named[entry.code].equivalents = list;
    for (const code of list.flat()) name(code);
  }
  for (const item of verified?.components ?? []) {
    if (offered.has(item.code)) continue;
    name(item.code);
    Object.assign(named[item.code], {
      equivalents: item.equivalents,
      ...checked(item.code),
    });
    for (const code of item.equivalents.flat()) name(code);
  }
  const source = verifiedMeta
    ? { ...catalogFile.source, verified: verifiedMeta }
    : catalogFile.source;
  return {
    offering: { ...offering, courses },
    catalog: { source, courses: named },
  };
}
