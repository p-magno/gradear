import { KNOWN_CAMPUSES } from "../adapters/unb/campus";
import type { Catalog } from "../adapters/unb/catalog";
import { type Offering, readOffering } from "../adapters/unb/offering";
import type { World } from "../equivalents/alternatives";
import { describeTimes } from "../text/format";
import {
  type Following,
  type Seen,
  type SeenCourse,
  classListOf,
  readSeen,
  sectionNews,
} from "./section-news";

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const VERSION = 1;

function isValidDay(text: unknown): text is string {
  if (typeof text !== "string" || !DAY.test(text)) return false;
  const date = new Date(`${text}T00:00:00Z`);
  return !Number.isNaN(date.getTime()) && date.toISOString().startsWith(text);
}

/** Minimal reference snapshot of a term's offering: no professors, rooms, seats or ratings. */
export interface Baseline {
  readonly version: 1;
  readonly term: string;
  /** By unit name: the day that unit was read in the reference list ("YYYY-MM-DD"). */
  readonly units: Readonly<Record<string, string>>;
  /** By course code: code, name, unit, unit reading day and section week masks. */
  readonly courses: Seen;
}

export interface CourseChanges {
  /** The day of the baseline reading for this course's unit ("YYYY-MM-DD"). */
  readonly since: string;
  /** Section ids that opened since the baseline. */
  readonly opened?: readonly string[];
  /** Subset of `opened` that existed without a time and now have one. */
  readonly placed?: readonly string[];
  /** By section id: the previous time string ("seg e qua 08:00–09:50"). */
  readonly moved?: Readonly<Record<string, string>>;
  /** By section id: the previous time string of a section that left the list. */
  readonly gone?: Readonly<Record<string, string>>;
  /** By section id: the previous time string of a section that lost its time or hours. */
  readonly unplaced?: Readonly<Record<string, string>>;
  /** By section id: previous time and new code when the course seems to have changed code. */
  readonly renamed?: Readonly<
    Record<string, { readonly was: string; readonly code: string }>
  >;
}

/** Compact diff between the December reference list and the current offering, computed at build time. */
export interface BaselineChanges {
  readonly version: 1;
  readonly term: string;
  /** Day of the current offering list ("YYYY-MM-DD"), never real time. */
  readonly at: string;
  readonly courses: Readonly<Record<string, CourseChanges>>;
}

export const emptyBaselineChanges = (
  term: string,
  at = "",
): BaselineChanges => ({
  version: VERSION,
  term,
  at,
  courses: {},
});

/** Builds the reference snapshot from the merged offering (via mergeOfferings), keeping each unit's reading day. */
export function buildBaseline(
  mergedOfferingFile: {
    readonly term: string;
    readonly collectedAt: string;
    readonly courses: readonly unknown[];
  },
  catalog: Catalog,
  offeringFiles: readonly {
    readonly term: string;
    readonly collectedAt: string;
    readonly courses: readonly { readonly code: string }[];
  }[],
): Baseline {
  if (offeringFiles.length === 0) {
    throw new Error("Cannot build a baseline with no offering files");
  }
  const term = mergedOfferingFile.term;
  const courseAt = new Map<string, string>();
  const units: Record<string, string> = {};

  for (const rawFile of offeringFiles) {
    if (rawFile.term !== term) {
      throw new Error(
        `Baseline files of different terms: ${term} and ${rawFile.term}`,
      );
    }
    for (const { code } of rawFile.courses) {
      const prevCourse = courseAt.get(code);
      if (!prevCourse || rawFile.collectedAt < prevCourse) {
        courseAt.set(code, rawFile.collectedAt);
      }
      const unit = catalog.courses.get(code)?.unit;
      if (unit && (!units[unit] || rawFile.collectedAt < units[unit])) {
        units[unit] = rawFile.collectedAt;
      }
    }
  }

  const offering = readOffering(mergedOfferingFile);
  const list = classListOf({ offering, catalog });
  const codes = new Set([
    ...list.offered.keys(),
    ...Object.keys(offering.unplaced),
  ]);
  const courses: Record<string, SeenCourse> = {};

  for (const code of codes) {
    const sections = list.sectionsOf(code);
    if (!sections) continue;
    const unit = list.unitOf(code);
    const at =
      courseAt.get(code) ??
      (unit ? units[unit] : undefined) ??
      offering.collectedAt;
    if (unit && (!units[unit] || at < units[unit])) {
      units[unit] = at;
    }
    const name =
      list.offered.get(code)?.name ?? catalog.courses.get(code)?.name ?? code;
    courses[code] = { at, name, unit, sections };
  }

  return {
    version: VERSION,
    term,
    units: Object.fromEntries(
      Object.entries(units).sort(([a], [b]) => a.localeCompare(b)),
    ),
    courses: Object.fromEntries(
      Object.entries(courses).sort(([a], [b]) => a.localeCompare(b)),
    ),
  };
}

/** Validates a baseline file strictly at build time; fails the build on invalid or mismatched data. */
export function parseBaseline(text: string, expectedTerm: string): Baseline {
  let raw: unknown;
  try {
    raw = JSON.parse(text);
  } catch {
    throw new Error("Invalid baseline file: could not parse JSON");
  }
  if (typeof raw !== "object" || raw === null || Array.isArray(raw)) {
    throw new Error("Invalid baseline file: expected a JSON object");
  }
  const file = raw as Partial<Record<keyof Baseline, unknown>>;
  if (file.version !== VERSION) {
    throw new Error(
      `Invalid baseline file: unsupported version ${String(file.version)} (expected ${VERSION})`,
    );
  }
  if (file.term !== expectedTerm) {
    throw new Error(
      `Baseline file is for term ${String(file.term)}, expected ${expectedTerm}`,
    );
  }
  if (
    typeof file.units !== "object" ||
    file.units === null ||
    Array.isArray(file.units)
  ) {
    throw new Error("Invalid baseline file: missing or invalid units map");
  }
  const unitEntries = Object.entries(file.units as Record<string, unknown>);
  for (const [unit, day] of unitEntries) {
    if (!unit.trim() || !isValidDay(day)) {
      throw new Error(
        `Invalid baseline file: invalid unit entry "${unit}" -> ${String(day)}`,
      );
    }
  }
  if (
    typeof file.courses !== "object" ||
    file.courses === null ||
    Array.isArray(file.courses)
  ) {
    throw new Error("Invalid baseline file: missing or invalid courses map");
  }
  const rawCourses = file.courses as Record<string, unknown>;
  for (const [code, entry] of Object.entries(rawCourses)) {
    if (typeof entry !== "object" || entry === null || Array.isArray(entry)) {
      throw new Error(`Invalid baseline file: invalid course entry "${code}"`);
    }
    const { at, sections } = entry as { at?: unknown; sections?: unknown };
    if (!isValidDay(at)) {
      throw new Error(
        `Invalid baseline file: invalid date "${String(at)}" for course "${code}"`,
      );
    }
    if (
      typeof sections !== "object" ||
      sections === null ||
      Array.isArray(sections)
    ) {
      throw new Error(
        `Invalid baseline file: invalid sections map for course "${code}"`,
      );
    }
  }
  const courses = readSeen(
    JSON.stringify({
      version: VERSION,
      term: expectedTerm,
      courses: rawCourses,
    }),
    expectedTerm,
  );
  if (Object.keys(courses).length !== Object.keys(rawCourses).length) {
    throw new Error(
      "Invalid baseline file: one or more courses have an invalid shape",
    );
  }
  return {
    version: VERSION,
    term: expectedTerm,
    units: Object.fromEntries(unitEntries) as Record<string, string>,
    courses,
  };
}

/**
 * Computes the diff between `baseline` and `world`, reusing `sectionNews` from `section-news.ts`
 * so every silence rule of ADR 0063 applies identically.
 */
export function computeBaselineChanges(
  baseline: Baseline,
  world: World,
  currentUnitDates?: ReadonlyMap<string, string>,
): BaselineChanges {
  const rawList = classListOf(world);

  // Units whose current reading is older than the baseline went back in time -> silence.
  const regressedUnits = new Set<string>();
  let effectiveAt = world.offering.collectedAt;
  if (currentUnitDates) {
    for (const [unit, currentDay] of currentUnitDates) {
      const baseDay = baseline.units[unit];
      if (baseDay && currentDay < baseDay) {
        regressedUnits.add(unit);
      } else if (currentDay > effectiveAt) {
        effectiveAt = currentDay;
      }
    }
  }

  const seen: Record<string, SeenCourse> = {};
  for (const [code, course] of Object.entries(baseline.courses)) {
    if (course.unit && regressedUnits.has(course.unit)) continue;
    seen[code] = course;
  }

  // Courses that had no sections in the baseline, in a unit that WAS read in the baseline:
  // add them to `seen` with empty sections so `sectionNews` marks their first opened sections
  // while still applying rename detection and keeping unknown/new units silent.
  for (const [code, offered] of rawList.offered) {
    if (code in seen) continue;
    const unit = rawList.unitOf(code);
    if (
      !unit ||
      !Object.hasOwn(baseline.units, unit) ||
      regressedUnits.has(unit)
    ) {
      continue;
    }
    seen[code] = {
      at: baseline.units[unit],
      name: offered.name,
      unit,
      sections: {},
    };
  }

  const list = { ...rawList, at: effectiveAt };
  const allCodes = [...new Set([...Object.keys(seen), ...list.offered.keys()])];
  const saved: string[] = [];
  for (const [code, course] of Object.entries(seen)) {
    for (const [id, week] of Object.entries(course.sections)) {
      if (week !== "") saved.push(`${code}-${id}`);
    }
  }

  const following: Following = {
    ...world,
    listed: allCodes,
    pending: [],
    saved,
    accepted: [],
    campuses: KNOWN_CAMPUSES,
    completed: null,
    direct: null,
    list,
  };

  const news = sectionNews(seen, following);

  const byCourse = new Map<
    string,
    {
      since: string;
      opened?: string[];
      placed?: string[];
      moved?: Record<string, string>;
      gone?: Record<string, string>;
      unplaced?: Record<string, string>;
      renamed?: Record<string, { was: string; code: string }>;
    }
  >();

  const entryOf = (code: string) => {
    let entry = byCourse.get(code);
    if (!entry) {
      entry = { since: seen[code]?.at ?? world.offering.collectedAt };
      byCourse.set(code, entry);
    }
    return entry;
  };

  for (const { code, sections, placed } of news.opened) {
    const entry = entryOf(code);
    const ids = sections.map(({ id }) => id).sort((a, b) => a.localeCompare(b));
    if (ids.length > 0) entry.opened = ids;
    if (placed.length > 0) {
      entry.placed = [...placed].sort((a, b) => a.localeCompare(b));
    }
  }

  for (const { course, id, was, now } of news.changed) {
    const entry = entryOf(course);
    if (now.kind === "moved") {
      (entry.moved ??= {})[id] = was;
    } else if (now.kind === "gone") {
      (entry.gone ??= {})[id] = was;
    } else if (now.kind === "unplaced") {
      (entry.unplaced ??= {})[id] = was;
    } else if (now.kind === "renamed") {
      // If the target code already had this section in the baseline (placed or unplaced),
      // it is not a renamed code: the old section is gone, and an unplaced target became placed.
      const targetSections = baseline.courses[now.code]?.sections;
      if (targetSections && Object.hasOwn(targetSections, id)) {
        (entry.gone ??= {})[id] = was;
        const targetSeen = seen[now.code];
        if (
          targetSeen &&
          targetSeen.sections[id] === "" &&
          list.offered.get(now.code)?.sections.some((s) => s.id === id)
        ) {
          const targetEntry = entryOf(now.code);
          targetEntry.opened = [
            ...new Set([...(targetEntry.opened ?? []), id]),
          ].sort((a, b) => a.localeCompare(b));
          targetEntry.placed = [
            ...new Set([...(targetEntry.placed ?? []), id]),
          ].sort((a, b) => a.localeCompare(b));
        }
      } else if (!list.has(course)) {
        (entry.renamed ??= {})[id] = { was, code: now.code };
      }
    }
  }

  return {
    version: VERSION,
    term: world.offering.term,
    at: effectiveAt,
    courses: Object.fromEntries(
      [...byCourse.entries()].sort(([a], [b]) => a.localeCompare(b)),
    ),
  };
}

function isStringRecord(value: unknown): value is Record<string, string> {
  return (
    typeof value === "object" &&
    value !== null &&
    !Array.isArray(value) &&
    Object.values(value).every((v) => typeof v === "string")
  );
}

function isStringArray(value: unknown): value is string[] {
  return (
    Array.isArray(value) && value.every((item) => typeof item === "string")
  );
}

function readRenamed(
  value: unknown,
): Record<string, { was: string; code: string }> | undefined {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return undefined;
  }
  const entries = Object.entries(value).flatMap(([id, item]) => {
    const { was, code } = (item ?? {}) as { was?: unknown; code?: unknown };
    return typeof was === "string" && typeof code === "string"
      ? [[id, { was, code }] as const]
      : [];
  });
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

/** Defensive browser reader: invalid, missing or mismatched data returns empty changes. */
export function readBaselineChanges(
  data: unknown,
  term: string,
): BaselineChanges {
  const empty = emptyBaselineChanges(term);
  if (typeof data !== "object" || data === null || Array.isArray(data)) {
    return empty;
  }
  const raw = data as Partial<Record<keyof BaselineChanges, unknown>>;
  if (
    raw.version !== VERSION ||
    raw.term !== term ||
    typeof raw.at !== "string" ||
    typeof raw.courses !== "object" ||
    raw.courses === null ||
    Array.isArray(raw.courses)
  ) {
    return empty;
  }
  const courses: Record<string, CourseChanges> = {};
  for (const [code, value] of Object.entries(
    raw.courses as Record<string, unknown>,
  )) {
    if (typeof value !== "object" || value === null || Array.isArray(value)) {
      continue;
    }
    const item = value as Partial<Record<keyof CourseChanges, unknown>>;
    if (!isValidDay(item.since)) continue;
    const opened = isStringArray(item.opened) ? item.opened : undefined;
    const placed = isStringArray(item.placed) ? item.placed : undefined;
    const moved = isStringRecord(item.moved) ? item.moved : undefined;
    const gone = isStringRecord(item.gone) ? item.gone : undefined;
    const unplaced = isStringRecord(item.unplaced) ? item.unplaced : undefined;
    const renamed = readRenamed(item.renamed);
    if (!opened && !moved && !gone && !unplaced && !renamed) continue;
    courses[code] = {
      since: item.since,
      ...(opened && { opened }),
      ...(placed && { placed }),
      ...(moved && { moved }),
      ...(gone && { gone }),
      ...(unplaced && { unplaced }),
      ...(renamed && { renamed }),
    };
  }
  return { version: VERSION, term, at: raw.at, courses };
}

/** "2026-12-19" -> "19/12"; empty string when invalid. */
export function shortBrazilianDay(iso: string): string {
  const match = /^(\d{4})-(\d{2})-(\d{2})$/.exec(iso);
  return match ? `${match[3]}/${match[2]}` : "";
}

export type SectionBadge =
  | { readonly kind: "opened"; readonly since: string }
  | { readonly kind: "placed"; readonly since: string }
  | { readonly kind: "moved"; readonly since: string; readonly was: string };

/** Badge for a specific offered section, or null when unchanged since the baseline. */
export function sectionBadgeFor(
  changes: BaselineChanges,
  course: string,
  id: string,
): SectionBadge | null {
  const info = changes.courses[course];
  if (!info) return null;
  if (info.opened?.includes(id)) {
    return {
      kind: info.placed?.includes(id) ? "placed" : "opened",
      since: info.since,
    };
  }
  const was = info.moved?.[id];
  if (was !== undefined) {
    return { kind: "moved", since: info.since, was };
  }
  return null;
}

/**
 * Checks every entry of `changes.json` against the loaded `offering`, so stale cache or mid-deploy
 * skew between the two files never shows a contradictory badge or notice (ADR 0064).
 */
export function reconcileBaselineChanges(
  changes: BaselineChanges,
  offering: Offering,
): BaselineChanges {
  const offeredByCourse = new Map(
    offering.courses.map((course) => [
      course.code,
      new Map(course.sections.map((section) => [section.id, section])),
    ]),
  );
  const unplacedByCourse = new Map(
    Object.entries(offering.unplaced).map(([code, ids]) => [
      code,
      new Set(ids),
    ]),
  );
  const hasInOffering = (code: string, id: string) =>
    (offeredByCourse.get(code)?.has(id) ?? false) ||
    (unplacedByCourse.get(code)?.has(id) ?? false);

  const courses: Record<string, CourseChanges> = {};
  for (const [code, info] of Object.entries(changes.courses)) {
    const offered = offeredByCourse.get(code);
    const unplacedIds = unplacedByCourse.get(code);

    const opened = info.opened?.filter((id) => offered?.has(id) ?? false);
    const openedSet = new Set(opened ?? []);
    const placed = info.placed?.filter((id) => openedSet.has(id));

    const movedEntries = Object.entries(info.moved ?? {}).filter(
      ([id, was]) => {
        const section = offered?.get(id);
        return section !== undefined && describeTimes(section) !== was;
      },
    );
    const goneEntries = Object.entries(info.gone ?? {}).filter(
      ([id]) => !hasInOffering(code, id),
    );
    const unplacedEntries = Object.entries(info.unplaced ?? {}).filter(
      ([id]) => unplacedIds?.has(id) ?? false,
    );
    const renamedEntries = Object.entries(info.renamed ?? {}).filter(
      ([id, { was, code: newCode }]) => {
        if (offeredByCourse.has(code) || unplacedByCourse.has(code)) {
          return false;
        }
        const target = offeredByCourse.get(newCode)?.get(id);
        return target !== undefined && describeTimes(target) === was;
      },
    );

    const kept: CourseChanges = {
      since: info.since,
      ...(opened && opened.length > 0 && { opened }),
      ...(placed && placed.length > 0 && { placed }),
      ...(movedEntries.length > 0 && {
        moved: Object.fromEntries(movedEntries),
      }),
      ...(goneEntries.length > 0 && { gone: Object.fromEntries(goneEntries) }),
      ...(unplacedEntries.length > 0 && {
        unplaced: Object.fromEntries(unplacedEntries),
      }),
      ...(renamedEntries.length > 0 && {
        renamed: Object.fromEntries(renamedEntries),
      }),
    };
    if (
      kept.opened ||
      kept.moved ||
      kept.gone ||
      kept.unplaced ||
      kept.renamed
    ) {
      courses[code] = kept;
    }
  }
  return { ...changes, courses };
}

/** Course-level summary badge for a picker or curriculum row, filtered to visible section ids. */
export function courseHasChange(
  changes: BaselineChanges,
  course: string,
  sectionIds?: readonly string[],
): {
  readonly kind: "opened" | "placed" | "moved";
  readonly since: string;
} | null {
  const info = changes.courses[course];
  if (!info) return null;
  const visible = sectionIds ? new Set(sectionIds) : null;
  const visibleOpened = (info.opened ?? []).filter(
    (id) => !visible || visible.has(id),
  );
  if (visibleOpened.length > 0) {
    const placedSet = new Set(info.placed ?? []);
    const allPlaced = visibleOpened.every((id) => placedSet.has(id));
    return { kind: allPlaced ? "placed" : "opened", since: info.since };
  }
  const hasMoved = Object.keys(info.moved ?? {}).some(
    (id) => !visible || visible.has(id),
  );
  if (hasMoved) return { kind: "moved", since: info.since };
  return null;
}

export interface LostSavedSection {
  readonly course: string;
  readonly id: string;
  readonly since: string;
  readonly was: string;
  readonly now:
    | { readonly kind: "gone" }
    | { readonly kind: "unplaced" }
    | { readonly kind: "renamed"; readonly code: string };
}

/** Saved/linked/pinned section keys ("COURSE-ID") that left the list, lost time or changed code. */
export function lostSavedIn(
  changes: BaselineChanges,
  keys: readonly string[],
): LostSavedSection[] {
  const out: LostSavedSection[] = [];
  for (const key of new Set(keys)) {
    const dash = key.indexOf("-");
    if (dash <= 0) continue;
    const course = key.slice(0, dash);
    const id = key.slice(dash + 1);
    const info = changes.courses[course];
    if (!info) continue;
    const renamed = info.renamed?.[id];
    if (renamed) {
      out.push({
        course,
        id,
        since: info.since,
        was: renamed.was,
        now: { kind: "renamed", code: renamed.code },
      });
      continue;
    }
    const gone = info.gone?.[id];
    if (gone !== undefined) {
      out.push({
        course,
        id,
        since: info.since,
        was: gone,
        now: { kind: "gone" },
      });
      continue;
    }
    const unplaced = info.unplaced?.[id];
    if (unplaced !== undefined) {
      out.push({
        course,
        id,
        since: info.since,
        was: unplaced,
        now: { kind: "unplaced" },
      });
    }
  }
  return out;
}
