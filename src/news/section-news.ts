import { inCampuses } from "../adapters/unb/campus";
import { DAY_BLOCKS } from "../adapters/unb/meeting-time";
import type { OfferedCourse } from "../adapters/unb/offering";
import type { Section } from "../engine/section";
import type { WeekMask } from "../engine/week-mask";
import {
  type AlternativesContext,
  type World,
  alternativesFor,
  haveOf,
  keyOf,
  offeredAlternatives,
} from "../equivalents/alternatives";
import { loadedUnits } from "../equivalents/units";
import { describeTimes } from "../text/format";

/** By id, the week of each Section of a Course; "" for one with no place in a week yet. */
export type Sections = Readonly<Record<string, string>>;

/** By section id, other codes that already had the same name (or counted as it) at the same time. */
export type Peers = Readonly<Record<string, readonly string[]>>;

/** A Course as the student last saw it. */
export interface SeenCourse {
  /** The day of that list. */
  readonly at: string;
  readonly name: string;
  /** Kept because the public file forgets a Course that nobody offers; null is unknown. */
  readonly unit: string | null;
  readonly sections: Sections;
  /** What another list of the same day had before this one. */
  readonly before?: Sections;
  /** Other codes that already existed alongside each Section in that list. */
  readonly peers?: Peers;
  /** The new Sections the card already showed, while they wait to be read. */
  readonly shown?: readonly string[];
}

/** By code. A Course whose unit nobody had read is not here: nothing is known of it. */
export type Seen = Readonly<Record<string, SeenCourse>>;

/** What the student follows, and what the site knows of it now. */
export interface Following extends World {
  /** The Courses on the list. */
  readonly listed: readonly string[];
  /** The mandatory Courses left, on the list or not. */
  readonly pending: readonly string[];
  /** The Sections of the Schedules the student saved, chose or pinned, as "course-id". */
  readonly saved: readonly string[];
  /** Keys of the equivalents accepted. */
  readonly accepted: readonly string[];
  readonly campuses: readonly string[];
  /** The transcript, as the equivalents read it. */
  readonly completed: AlternativesContext["completed"];
  readonly direct: AlternativesContext["direct"];
  readonly list: ClassList;
}

/** A Section of a saved Schedule that is not what it was. */
export interface ChangedSection {
  readonly course: string;
  readonly name: string;
  readonly id: string;
  /** "seg e qua 10:00–11:50" */
  readonly was: string;
  readonly now:
    | { readonly kind: "gone" }
    /** On the list, without the time or the hours that a Schedule needs. */
    | { readonly kind: "unplaced" }
    | { readonly kind: "moved"; readonly times: string }
    /** Not there, but another code has the same Section at the same time. */
    | { readonly kind: "renamed"; readonly code: string };
}

/** A Course that has Sections it did not have. */
export interface OpenedCourse {
  readonly code: string;
  /** For each followed Course, the alternative sets of companions. An empty set means alone. */
  readonly countsFor: ReadonlyMap<string, readonly (readonly string[])[]>;
  readonly sections: readonly Section[];
  /** Of those, the ones that were on the list without a place in a week. */
  readonly placed: readonly string[];
}

export interface SectionNews {
  readonly changed: readonly ChangedSection[];
  readonly opened: readonly OpenedCourse[];
}

const weekText = (week: WeekMask) =>
  week.map((day) => day.toString(16)).join(".");

function timesOf(text: string): string {
  const meetings = text
    .split(".")
    .flatMap((mask, day) =>
      DAY_BLOCKS.flatMap((hours, block) =>
        (Number.parseInt(mask, 16) >> block) & 1
          ? [{ day, block, ...hours }]
          : [],
      ),
    );
  return describeTimes({ meetings });
}

function same(a: Sections, b: Sections): boolean {
  const ids = Object.keys(a);
  return (
    ids.length === Object.keys(b).length && ids.every((id) => a[id] === b[id])
  );
}

/** The public list of now, read the way it is compared. */
export interface ClassList {
  readonly at: string;
  readonly offered: ReadonlyMap<string, OfferedCourse>;
  /** Whether the Course has any Section, with or without a time. */
  has(code: string): boolean;
  unitOf(code: string): string | null;
  /**
   * Null when nothing tells that the unit of the Course was read: no Section means nothing then.
   * `seen` names the unit of a Course that left the list.
   */
  sectionsOf(code: string, seen?: SeenCourse): Sections | null;
  /** Other codes on this list that already share the name (or count as it), section and time. */
  peersOf(code: string): Peers | undefined;
}

/**
 * `unitOf` helps with the Courses that nobody offers and the catalogue of the public file leaves
 * out: the Curriculum names their unit.
 */
export function classListOf(
  { offering, catalog }: World,
  unitOf: (code: string) => string | null | undefined = () => null,
): ClassList {
  const offered = new Map(offering.courses.map((c) => [c.code, c]));
  const known = (code: string) => catalog.courses.get(code)?.unit ?? null;
  const units = loadedUnits({
    courses: [...offered.keys(), ...Object.keys(offering.unplaced)].map(
      (code) => ({ unit: known(code) }),
    ),
  });
  const has = (code: string) =>
    offered.has(code) || Object.hasOwn(offering.unplaced, code);
  const unit = (code: string) => known(code) ?? unitOf(code) ?? null;
  let bySlot: Map<string, OfferedCourse[]> | null = null;
  const slotIndex = () => {
    if (bySlot) return bySlot;
    bySlot = new Map();
    for (const course of offered.values()) {
      for (const { id, week } of course.sections) {
        const key = `${id}\0${weekText(week)}`;
        const group = bySlot.get(key);
        if (group) group.push(course);
        else bySlot.set(key, [course]);
      }
    }
    return bySlot;
  };
  return {
    at: offering.collectedAt,
    offered,
    has,
    unitOf: unit,
    sectionsOf(code, seen) {
      if (!has(code) && !units.has(unit(code) ?? seen?.unit ?? "")) return null;
      return Object.fromEntries([
        ...(offering.unplaced[code] ?? []).map((id) => [id, ""]),
        ...(offered.get(code)?.sections ?? []).map(({ id, week }) => [
          id,
          weekText(week),
        ]),
      ]);
    },
    peersOf(code) {
      const course = offered.get(code);
      if (!course) return undefined;
      const index = slotIndex();
      const equivalents = new Set(
        (catalog.courses.get(code)?.equivalents ?? [])
          .filter((eq) => eq.length === 1)
          .map((eq) => eq[0]),
      );
      const entries: [string, readonly string[]][] = [];
      for (const { id, week } of course.sections) {
        const group = index.get(`${id}\0${weekText(week)}`);
        if (!group || group.length < 2) continue;
        const codes = group
          .filter(
            (other) =>
              other.code !== code &&
              (other.name === course.name || equivalents.has(other.code)),
          )
          .map((other) => other.code)
          .sort((a, b) => a.localeCompare(b));
        if (codes.length > 0) entries.push([id, codes]);
      }
      return entries.length > 0 ? Object.fromEntries(entries) : undefined;
    },
  };
}

/** What the student has, by the transcript and by the equivalences: none of it is news. */
const hadBy = (following: Following) =>
  haveOf({ ...following, wanted: [] }) ?? new Set<string>();

function rootsOf(following: Following): string[] {
  const had = hadBy(following);
  return [...new Set([...following.listed, ...following.pending])].filter(
    (code) => !had.has(code),
  );
}

const equivalentsOf = (code: string, { catalog }: World) =>
  catalog.courses.get(code)?.equivalents ?? [];

const courseOf = (key: string) => key.split("-")[0];

/** Every Course to write down: what the student follows, and what may take its place. */
export function followedCodes(following: Following): string[] {
  const { listed, saved, accepted, list } = following;
  const roots = rootsOf(following);
  const replaceable = roots.filter(
    (code) => listed.includes(code) || !list.offered.has(code),
  );
  return [
    ...new Set([
      ...saved.map(courseOf),
      ...roots,
      ...replaceable.flatMap((code) => equivalentsOf(code, following).flat()),
      ...accepted.flatMap((key) => key.split("+")),
    ]),
  ];
}

/**
 * Whether the site went back to a list the student saw before the last one. The day of the list
 * is the oldest among the units, so two lists may have the same: then the Sections tell.
 */
function wentBack(
  { at, before }: SeenCourse,
  now: Sections,
  list: ClassList,
): boolean {
  return (
    list.at < at ||
    (list.at === at && before !== undefined && same(before, now))
  );
}

/**
 * Whether `course` is the one seen as `old` with a new code: the old one left the list whole, and
 * this one has its name, or counts as it, and the same Section at the same time.
 */
function isNewCodeOf(
  old: string,
  { code, name }: OfferedCourse,
  { id, week }: Section,
  seen: Seen,
  following: Following,
): boolean {
  const { list } = following;
  const known = seen[old];
  return (
    !list.has(old) &&
    known.at <= list.at &&
    known.sections[id] === weekText(week) &&
    !known.peers?.[id]?.includes(code) &&
    (known.name === name ||
      equivalentsOf(old, following).some((codes) => codes.join() === code))
  );
}

/** What happened to a Section of a saved Schedule; null when nothing did, or nothing is sure. */
function changeOf(
  key: string,
  seen: Seen,
  following: Following,
): ChangedSection | null {
  const { list } = following;
  const course = courseOf(key);
  const id = key.slice(course.length + 1);
  const known = seen[course];
  const was = known?.sections[id];
  if (!was) return null;
  const tell = (now: ChangedSection["now"]) => ({
    course,
    name: known.name,
    id,
    was: timesOf(was),
    now,
  });
  const sections = list.sectionsOf(course, known);
  if (!sections || wentBack(known, sections, list)) return null;
  const renamed = [...list.offered.values()].find((other) =>
    other.sections.some(
      (section) =>
        section.id === id &&
        isNewCodeOf(course, other, section, seen, following),
    ),
  );
  if (renamed) return tell({ kind: "renamed", code: renamed.code });
  const now = sections[id];
  if (now === was) return null;
  if (now === undefined) return tell({ kind: "gone" });
  if (now === "") return tell({ kind: "unplaced" });
  return tell({ kind: "moved", times: timesOf(now) });
}

/** The Sections of a Course that the student did not see, where it can be told. */
function freshIn(
  code: string,
  seen: Seen,
  following: Following,
): { sections: readonly Section[]; first: boolean } {
  const { list, campuses } = following;
  const known = seen[code];
  const now = list.sectionsOf(code, known);
  const course = list.offered.get(code);
  const first =
    !!known && Object.values(known.sections).every((week) => week === "");
  if (!known || !now || !course || wentBack(known, now, list)) {
    return { sections: [], first };
  }
  const fresh = course.sections.filter(
    (section) =>
      !known.sections[section.id] &&
      !Object.keys(seen).some((old) =>
        isNewCodeOf(old, course, section, seen, following),
      ),
  );
  const near = inCampuses(fresh, campuses);
  // The first Sections of a Course are told wherever they are: the screen says the campus.
  return { sections: near.length > 0 || !first ? near : fresh, first };
}

/**
 * The equivalents of a Course that are worth telling: the ones the student accepted, which are in
 * the search, and all of them for a Course that has no Section of its own (ADR 0062).
 */
function waysTo(root: string, following: Following): string[][] {
  const { list, accepted, campuses } = following;
  const context = { ...following, wanted: [] };
  const alternatives = list.offered.has(root)
    ? alternativesFor(root, context).alternatives.filter(({ key }) =>
        accepted.includes(key),
      )
    : offeredAlternatives(root, context, campuses);
  return alternatives.map(({ courses }) => courses.map(({ code }) => code));
}

/** What changed since the list the student saw, only where the two lists can tell. */
export function sectionNews(seen: Seen, following: Following): SectionNews {
  const { listed, saved } = following;
  const had = hadBy(following);
  const opened = new Map<string, OpenedCourse>();
  const look = (code: string, root: string, along: readonly string[]) => {
    const existing = opened.get(code);
    if (existing) {
      const countsFor = new Map(existing.countsFor);
      const ways = countsFor.get(root) ?? [];
      if (ways.some((way) => keyOf(way) === keyOf(along))) return;
      countsFor.set(root, [...ways, along]);
      opened.set(code, { ...existing, countsFor });
      return;
    }
    const { sections, first } = freshIn(code, seen, following);
    // Off the list, the student only waits for what had no Section at all.
    const awaited = code !== root || first || listed.includes(code);
    if (sections.length === 0 || !awaited || had.has(code)) return;
    opened.set(code, {
      code,
      countsFor: new Map([[root, [along]]]),
      sections,
      placed: sections
        .map(({ id }) => id)
        .filter((id) => seen[code].sections[id] === ""),
    });
  };
  const roots = rootsOf(following);
  for (const root of roots) look(root, root, []);
  for (const root of roots) {
    for (const codes of waysTo(root, following)) {
      for (const code of codes) {
        look(
          code,
          root,
          codes.filter((other) => other !== code),
        );
      }
    }
  }
  return {
    changed: [...new Set(saved)].flatMap(
      (key) => changeOf(key, seen, following) ?? [],
    ),
    opened: [...opened.values()],
  };
}

/** The Courses with something to tell. */
export function unreadIn({ changed, opened }: SectionNews): Set<string> {
  return new Set([
    ...changed.map(({ course }) => course),
    ...opened.map(({ code }) => code),
  ]);
}

/**
 * The list seen, with the mark of the new Sections that the card shows. It is the same object when
 * all of them were already marked: then the card tells nothing for the first time. The mark goes
 * away by itself when the Course moves on (`remember`).
 */
export function markShown(seen: Seen, opened: readonly OpenedCourse[]): Seen {
  let next = seen;
  for (const { code, sections } of opened) {
    const known = seen[code];
    if (!known) continue;
    const shown = known.shown ?? [];
    const fresh = sections
      .map(({ id }) => id)
      .filter((id) => !known.sections[id] && !shown.includes(id));
    if (fresh.length === 0) continue;
    next = { ...next, [code]: { ...known, shown: [...shown, ...fresh] } };
  }
  return next;
}

function samePeers(a: Peers | undefined, b: Peers | undefined): boolean {
  if (a === b) return true;
  if (!a || !b) return false;
  const ids = Object.keys(a);
  return (
    ids.length === Object.keys(b).length &&
    ids.every(
      (id) =>
        a[id].length === b[id]?.length &&
        a[id].every((code, i) => code === b[id][i]),
    )
  );
}

function mergePeers(
  known: SeenCourse | undefined,
  sections: Sections,
  fresh: Peers | undefined,
): Peers | undefined {
  const entries: [string, readonly string[]][] = [];
  for (const [id, time] of Object.entries(sections)) {
    if (!time) continue;
    const kept =
      known && known.sections[id] === time ? (known.peers?.[id] ?? []) : [];
    const now = fresh?.[id] ?? [];
    if (kept.length === 0 && now.length === 0) continue;
    const codes = [...new Set([...kept, ...now])].sort((a, b) =>
      a.localeCompare(b),
    );
    entries.push([id, codes]);
  }
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

function mergeUnreadPeers(
  known: SeenCourse,
  sections: Sections,
  fresh: Peers | undefined,
): Peers | undefined {
  if (!fresh) return known.peers;
  const entries: [string, readonly string[]][] = [];
  const ids = new Set([
    ...Object.keys(known.peers ?? {}),
    ...Object.keys(fresh),
  ]);
  for (const id of ids) {
    const kept = known.peers?.[id] ?? [];
    const time = known.sections[id];
    const now = time && sections[id] === time ? (fresh[id] ?? []) : [];
    if (kept.length === 0 && now.length === 0) continue;
    const codes = [...new Set([...kept, ...now])].sort((a, b) =>
      a.localeCompare(b),
    );
    entries.push([id, codes]);
  }
  return entries.length > 0 ? Object.fromEntries(entries) : undefined;
}

/**
 * The list of now as the last one seen, for the next visit. A Course with something unread keeps
 * its stored state so the notice waits, only accumulating new peers on sections whose time stayed
 * the same; a Course whose list cannot be trusted stays untouched.
 */
export function remember(
  seen: Seen,
  codes: readonly string[],
  list: ClassList,
  unread: ReadonlySet<string> = new Set(),
): Seen {
  const next: Record<string, SeenCourse> = { ...seen };
  for (const code of codes) {
    const known = seen[code];
    const sections = list.sectionsOf(code, known);
    if (!sections) continue;
    if (known && wentBack(known, sections, list)) continue;
    if (unread.has(code)) {
      if (!known) continue;
      const peers = mergeUnreadPeers(known, sections, list.peersOf(code));
      if (!samePeers(known.peers, peers)) {
        next[code] = { ...known, ...(peers && { peers }) };
      }
      continue;
    }
    const before =
      known && !same(known.sections, sections) ? known.sections : known?.before;
    const peers = mergePeers(known, sections, list.peersOf(code));
    next[code] = {
      at: list.at,
      name: list.offered.get(code)?.name ?? known?.name ?? code,
      unit: list.unitOf(code) ?? known?.unit ?? null,
      sections,
      ...(known?.at === list.at && before && { before }),
      ...(peers && { peers }),
    };
  }
  return next;
}

const DAY = /^\d{4}-\d{2}-\d{2}$/;
const COURSE = /^[A-Z]{2,6}\d{3,4}$/;
const WEEK = /^([0-9a-f]{1,4}(\.[0-9a-f]{1,4}){5})?$/;

function readSections(value: unknown): Sections | null {
  if (typeof value !== "object" || value === null) return null;
  const entries = Object.entries(value);
  return entries.every(
    ([, week]) => typeof week === "string" && WEEK.test(week),
  )
    ? Object.fromEntries(entries)
    : null;
}

function readPeers(value: unknown): Peers | null {
  if (typeof value !== "object" || value === null || Array.isArray(value)) {
    return null;
  }
  const entries = Object.entries(value);
  if (entries.length === 0) return null;
  return entries.every(
    ([, codes]) =>
      Array.isArray(codes) &&
      codes.length > 0 &&
      codes.every((code) => typeof code === "string" && COURSE.test(code)),
  )
    ? Object.fromEntries(entries)
    : null;
}

function readShown(value: unknown): readonly string[] | null {
  return Array.isArray(value) &&
    value.length > 0 &&
    value.every((id) => typeof id === "string")
    ? value
    : null;
}

function readCourse(value: unknown): SeenCourse | null {
  const { at, name, unit, sections, before, peers, shown } = (value ??
    {}) as Partial<Record<keyof SeenCourse, unknown>>;
  const read = readSections(sections);
  if (!read || typeof at !== "string" || !DAY.test(at)) return null;
  const earlier = readSections(before);
  const alongside = readPeers(peers);
  const marked = readShown(shown);
  return {
    at,
    name: typeof name === "string" ? name : "",
    unit: typeof unit === "string" ? unit : null,
    sections: read,
    ...(earlier && { before: earlier }),
    ...(alongside && { peers: alongside }),
    ...(marked && { shown: marked }),
  };
}

/** The number changes with the shape of what is kept: a list in another shape starts over. */
const VERSION = 1;

/** Anyone can edit the storage: what is not a list of this Term, as written here, is left out. */
export function readSeen(text: string | null, term: string): Seen {
  try {
    const data = JSON.parse(text ?? "null");
    if (data?.version !== VERSION || data.term !== term) return {};
    return Object.fromEntries(
      Object.entries(data.courses ?? {}).flatMap(([code, value]) => {
        const course = COURSE.test(code) ? readCourse(value) : null;
        return course ? [[code, course] as const] : [];
      }),
    );
  } catch {
    return {};
  }
}

export function seenText(seen: Seen, term: string): string {
  return JSON.stringify({ version: VERSION, term, courses: seen });
}
