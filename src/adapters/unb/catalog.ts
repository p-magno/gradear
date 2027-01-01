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
  /** When `equivalents` was read on SIGAA, "2026-12-21"; absent when nobody did. */
  readonly equivalencesCheckedAt?: string;
}

export interface CatalogVerified {
  readonly title: string;
  readonly publisher: string;
  readonly url: string;
  readonly checkedAt: string;
  readonly count: number;
}

export interface CatalogSource {
  readonly title: string;
  readonly publisher: string;
  readonly url: string;
  readonly license: string;
  /** Date of the file that has the expressions, "2022-03-28". */
  readonly equivalencesAt: string | null;
  readonly verified: CatalogVerified | null;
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

function checked(value: unknown): { equivalencesCheckedAt?: string } {
  const day = text(value);
  return day && /^\d{4}-\d{2}-\d{2}$/.test(day)
    ? { equivalencesCheckedAt: day }
    : {};
}

function readVerified(value: unknown): CatalogVerified | null {
  const verified = record(value);
  const [title, publisher, url, checkedAt] = [
    "title",
    "publisher",
    "url",
    "checkedAt",
  ].map((field) => text(verified?.[field]));
  const count = verified?.count;
  if (
    !title ||
    !publisher ||
    !url ||
    !checkedAt ||
    typeof count !== "number" ||
    !Number.isInteger(count) ||
    count < 1
  ) {
    return null;
  }
  return { title, publisher, url, checkedAt, count };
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
    verified: readVerified(source?.verified),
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
        ...checked(entry?.equivalencesCheckedAt),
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
      ...checked(course.equivalencesCheckedAt),
    });
  }
  return { source: readSource(record(record(data)?.catalog)?.source), courses };
}
