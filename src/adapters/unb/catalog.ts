import { titleCase } from "./offering";

/** Alternatives of codes: each inner list is required together; null means unknown. */
export type Alternatives = readonly (readonly string[])[] | null;

export interface CatalogCourse {
  readonly code: string;
  readonly name: string;
  readonly unit: string | null;
  /** `[[Y]]` on X: taking Y fulfils X. Never the other way round, never chained (ADR 0031). */
  readonly equivalents: Alternatives;
  readonly prerequisites: Alternatives;
}

export interface CatalogSource {
  readonly title: string;
  readonly publisher: string;
  readonly url: string;
  readonly license: string;
  /** Date of the file that has the expressions, "2022-03-28". */
  readonly equivalencesAt: string | null;
}

export interface Catalog {
  readonly source: CatalogSource | null;
  readonly courses: ReadonlyMap<string, CatalogCourse>;
}

const record = (value: unknown): Record<string, unknown> | null =>
  typeof value === "object" && value !== null
    ? (value as Record<string, unknown>)
    : null;

const text = (value: unknown) => (typeof value === "string" ? value : null);

function alternatives(value: unknown): Alternatives {
  const valid =
    Array.isArray(value) &&
    value.every(
      (item) =>
        Array.isArray(item) &&
        item.length > 0 &&
        item.every((code) => typeof code === "string"),
    );
  return valid ? (value as string[][]) : null;
}

function readSource(value: unknown): CatalogSource | null {
  const source = record(value);
  const [title, publisher, url, license] = [
    "title",
    "publisher",
    "url",
    "license",
  ].map((field) => text(source?.[field]));
  if (!title || !publisher || !url || !license) return null;
  const files = Array.isArray(source?.files) ? source.files : [];
  const expressions = files
    .map(record)
    .find((file) => file?.role === "expressions");
  return {
    title,
    publisher,
    url,
    license,
    equivalencesAt: text(expressions?.publishedAt),
  };
}

/**
 * Reads what `scripts/fetch-data.mts` put in term.json. A file from before the catalogue (a
 * PWA that went offline with old data) has none of it: every course is then unknown.
 */
export function readCatalog(data: unknown): Catalog {
  const courses = new Map<string, CatalogCourse>();
  const cited = record(record(record(data)?.catalog)?.courses);
  for (const [code, value] of Object.entries(cited ?? {})) {
    const entry = record(value);
    const name = text(entry?.name);
    if (name) {
      courses.set(code, {
        code,
        name: titleCase(name),
        unit: text(entry?.unit),
        equivalents: alternatives(entry?.equivalents),
        prerequisites: alternatives(entry?.prerequisites),
      });
    }
  }
  const offered = record(record(data)?.offering)?.courses;
  for (const value of Array.isArray(offered) ? offered : []) {
    const course = record(value);
    const code = text(course?.code);
    if (!course || !code) continue;
    courses.set(code, {
      code,
      name: titleCase(text(course.name) ?? code),
      unit: text(course.unit),
      equivalents: alternatives(course.equivalents),
      prerequisites: alternatives(course.prerequisites),
    });
  }
  return { source: readSource(record(record(data)?.catalog)?.source), courses };
}
