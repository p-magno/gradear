"use client";

import { CourseNames } from "../icons/course-icon";
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import {
  DEFAULT_CAMPUSES,
  KNOWN_CAMPUSES,
  inCampuses,
  travelMinutes,
} from "../../adapters/unb/campus";
import type { OfferedCourse, Offering } from "../../adapters/unb/offering";
import { type PassRates, readPassRates } from "../../adapters/unb/pass-rates";
import type { Reviews } from "../../adapters/unb/reviews";
import { type Catalog, readCatalog } from "../../adapters/unb/catalog";
import { type Context, NO_CONTEXT } from "../../criteria/criteria";
import { creditLimit } from "../../curriculum/credit-limit";
import { usePublishedCredits } from "./published-credits";
import { homeCampusesOf } from "../../curriculum/home-campus";
import { findCurriculum } from "../../curriculum/read";
import { lockedIn } from "../../curriculum/unlocks";
import type { Candidate } from "../../engine/generate";
import { type Section, isFull } from "../../engine/section";
import {
  EMPTY_WEEK,
  type WeekMask,
  blocksIn,
  clashes,
  subtract,
  unite,
} from "../../engine/week-mask";
import {
  type Alternative,
  alternativesFor,
  haveOf,
  keyOf,
} from "../../equivalents/alternatives";
import { candidatesWith } from "../../equivalents/candidates";
import { conflictOf, inSearch } from "../../planner/blocked";
import { chosenSchedule } from "../../planner/chosen";
import { type PlanRequest, scheduleOf } from "../../planner/plan";
import { dealAgain } from "../guide/session";
import { play } from "../sound/play";
import { sectionsByChoice, withoutCourses } from "../../planner/professors";
import { withSections } from "../../planner/same-times";
import { relevantWeights, weightsFromTiers } from "../../scoring/weights";
import type { Choices, Panel } from "./choices";
import type { Wanted } from "./course-picker";
import type { Mark } from "./marks";
import { shortNames } from "../../text/short-name";
import { scheduleKey } from "./schedule-list";
import { toTop } from "./to-top";
import { useBlocked } from "./use-blocked";
import { useChoices } from "./use-choices";
import { type CurriculaState, loadCurricula } from "./use-curricula";
import { useOpenedWeek } from "./use-opened-week";
import { usePlan } from "./use-plan";
import { termDates } from "../../adapters/unb/terms";
import { Invite } from "../questionnaire/invite";
import { reconcileBaselineChanges } from "../../news/baseline-changes";
import { useChanges } from "../news/use-changes";
import { SectionNewsProvider } from "../news/use-section-news";
import { useTourOn } from "../tour/state";
import { useRecord, takenOf } from "./use-transcript";

/** How many Schedules the search keeps, the best ones. */
export const KEPT = 20;
const COLORS = 7;

const NO_CATALOG = readCatalog(null);
const NO_PASS_RATES = readPassRates(null);

export interface Term {
  readonly offering: Offering;
  /** What each course counts as and asks for; absent in a file from before the catalogue. */
  readonly catalog?: Catalog;
  readonly reviews: Reviews;
  /** Official and provisional pass rates; absent in a file from before pass-rates.json. */
  readonly passRates?: PassRates;
  readonly reviewsPublished: boolean;
  /** True with the invented sample of data/sample. */
  readonly sample: boolean;
}

/** The pinned Section alone, or all of them. */
function pinnedOr(
  sections: readonly Section[],
  pinned: string | undefined,
): readonly Section[] {
  const pin = sections.filter(({ id }) => id === pinned);
  return pin.length > 0 ? pin : sections;
}

/** The wanted Courses for which every way to take them, themselves or an Alternative, is so. */
function wantedWhere(
  wanted: readonly Wanted[],
  candidates: readonly Candidate[],
  so: (candidate: Candidate) => boolean,
): Wanted[] {
  return wanted.filter(({ code }) => {
    const ways = candidates.filter((c) =>
      (c.fulfils ?? [c.code]).includes(code),
    );
    return ways.length > 0 && ways.every(so);
  });
}

/** Add another campus only if the alternative cannot be taken at an accepted one. */
function includingAlternative(
  campuses: readonly string[],
  alternative: Alternative,
) {
  const where = alternative.courses.flatMap((course) =>
    course.campuses.map(({ campus }) => campus),
  );
  if (where.some((campus) => campus === "unknown" || campuses.includes(campus)))
    return campuses;
  return KNOWN_CAMPUSES.filter(
    (campus) => campuses.includes(campus) || where.includes(campus),
  );
}

/** The pins left when only these campuses are accepted. */
function pinnedWithin(
  campuses: readonly string[],
  pinned: Readonly<Record<string, string>>,
  offering: Offering,
): Record<string, string> {
  return Object.fromEntries(
    Object.entries(pinned).filter(([code, id]) => {
      const held = offering.courses
        .find((course) => course.code === code)
        ?.sections.find((section) => section.id === id);
      return !held || inCampuses([held], campuses).length > 0;
    }),
  );
}

/** The data the Criteria need, only about what the student is choosing from. */
function contextFor(
  candidates: readonly Candidate[],
  { ratings, difficulty }: Reviews,
  passRates: PassRates,
  about: Pick<Context, "avoid" | "shift" | "locked">,
): Context {
  const professors = new Set(
    candidates.flatMap((c) => c.sections.flatMap((s) => s.professors)),
  );
  const codes = new Set(candidates.map(({ code }) => code));
  return {
    ...NO_CONTEXT,
    ...about,
    seatsKnown: candidates.some((c) =>
      c.sections.some(({ seats }) => seats !== null),
    ),
    ratings: new Map([...ratings].filter(([name]) => professors.has(name))),
    difficulty: new Map([...difficulty].filter(([code]) => codes.has(code))),
    passRates: new Map(
      [...codes].flatMap((code) => {
        const rate = passRates.ofCourse(code);
        return rate ? [[code, rate] as const] : [];
      }),
    ),
  };
}

/**
 * Everything the panels share: the data of the term, what the student decided and what the
 * search found. Each panel reads it with `useWorkspace` and changes it with `choose`.
 */
function useWorkspaceState(
  {
    offering,
    catalog = NO_CATALOG,
    reviews,
    passRates = NO_PASS_RATES,
    reviewsPublished,
    sample,
  }: Term,
  spawn?: () => Worker,
) {
  const [decided, save] = useChoices();
  const rawChanges = useChanges(offering.term);
  const changes = useMemo(
    () => reconcileBaselineChanges(rawChanges, offering),
    [rawChanges, offering],
  );
  const choices = useMemo(
    () =>
      decided.campuses.length > 0
        ? decided
        : { ...decided, campuses: DEFAULT_CAMPUSES },
    [decided],
  );
  const [record, saveRecord] = useRecord();
  // Keep old links untouched until the first edit when there is no degree to read.
  const choose = useCallback(
    (change: Partial<Choices>) =>
      save((now) => {
        const next = { ...now, ...change };
        const open = next.campuses.length === 0 && next.wanted.length > 0;
        return open && !(next.curriculum ?? record.curriculum)
          ? { ...change, campuses: DEFAULT_CAMPUSES }
          : change;
      }),
    [save, record.curriculum],
  );
  const [comparing, setComparing] = useState<readonly string[]>([]);
  const [curricula, setCurricula] = useState<CurriculaState>({
    status: "loading",
  });
  const asked = useRef(false);
  /** A failed reading is tried again by the next screen that asks. */
  const askCurricula = useCallback(() => {
    if (asked.current) return;
    asked.current = true;
    void loadCurricula().then((state) => {
      if (state.status !== "ready") asked.current = false;
      setCurricula(state);
    });
  }, []);
  const title = useRef<HTMLHeadingElement>(null);
  /** From a choice until its screen closes. In memory only: a reload does not celebrate (ADR 0043). */
  const [picked, setPicked] = useState(false);
  const {
    wanted,
    tiers,
    shift,
    pinned,
    favourites,
    professors,
    campuses,
    alternatives,
    selected,
  } = choices;
  const [blocked, saveBlocked] = useBlocked();
  /** One mark for each hour: what a link asks to avoid gives way to "Não posso" of this device. */
  const avoid = useMemo(
    () =>
      clashes(choices.avoid, blocked)
        ? subtract(choices.avoid, blocked)
        : choices.avoid,
    [choices.avoid, blocked],
  );
  /** An address from before the guided path has no panel: with a schedule, it opens the week. */
  let opening: Panel = "start";
  if (selected) opening = "week";
  else if (wanted.length > 0) opening = "guide";
  const panel = choices.panel ?? opening;

  /** Null until a transcript was read: then nothing counts as passed. */
  const completed = useMemo(
    () =>
      record.passed.length > 0 || record.pending.length > 0
        ? new Set(record.passed)
        : null,
    [record],
  );
  const direct = useMemo(
    () => (completed ? takenOf(record) : null),
    [completed, record],
  );

  /** The one picked by hand, else the one the transcript names; it is only read when there is one. */
  const chosenDegree = choices.curriculum ?? record.curriculum;
  useEffect(() => {
    if (chosenDegree) askCurricula();
  }, [chosenDegree, askCurricula]);
  const degree = useMemo(() => {
    if (curricula.status !== "ready") return undefined;
    const find = (code?: string | null) =>
      findCurriculum(curricula.curricula, code);
    return find(choices.curriculum) ?? find(record.curriculum);
  }, [curricula, choices.curriculum, record.curriculum]);
  const maxCredits = creditLimit(
    degree?.maxHoursPerTerm,
    usePublishedCredits(),
  );
  const home = useMemo(
    () =>
      degree
        ? homeCampusesOf(
            degree,
            new Map(offering.courses.map((course) => [course.code, course])),
          )
        : [],
    [degree, offering],
  );
  /** What the degree still has locked, for the criterion and for "Quero pegar" (ADR 0045). */
  const locked = useMemo(
    () =>
      degree
        ? lockedIn(degree, catalog, new Set(record.passed), takenOf(record), [
            ...wanted.map(({ code }) => code),
            ...alternatives.flatMap((key) => key.split("+")),
          ])
        : [],
    [degree, catalog, record, wanted, alternatives],
  );
  const waysToOpen = useMemo(() => locked.map(({ ways }) => ways), [locked]);

  /**
   * The same search with the full Sections in: it only reads the Schedule the student opened.
   * After the result a granted Section may be full, and it still has to be seen to be marked.
   */
  const everything = useMemo<PlanRequest | null>(() => {
    const byCode = new Map(offering.courses.map((c) => [c.code, c]));
    const passed = new Set(record.passed);
    const offered = wanted.filter(
      ({ code }) => byCode.has(code) && !passed.has(code),
    );
    const base = offered.flatMap(({ code }) => {
      const course = byCode.get(code) as OfferedCourse;
      const sections = inCampuses(course.sections, campuses);
      // No section at an accepted campus: the course stays out and the picker says why.
      if (sections.length === 0) return [];
      return [{ ...course, sections: pinnedOr(sections, pinned[code]) }];
    });
    const wantedCodes = wanted.map(({ code }) => code);
    const accepted = candidatesWith(base, alternatives, {
      catalog,
      offering,
      wanted: wantedCodes,
      required: wanted.filter((w) => w.required).map((w) => w.code),
      pinned,
      completed,
      direct,
    });
    // An alternative is taken where the student accepted to be, and at the pinned section.
    const own = new Set(base.map(({ code }) => code));
    const candidates = accepted.candidates.flatMap((candidate) => {
      if (own.has(candidate.code)) return [candidate];
      const sections = inCampuses(candidate.sections, campuses);
      const kept = pinnedOr(sections, pinned[candidate.code]);
      return kept.length > 0 ? [{ ...candidate, sections: kept }] : [];
    });
    if (candidates.length === 0) return null;
    const counted = new Set(candidates.flatMap((c) => c.fulfils ?? [c.code]));
    const context = contextFor(candidates, reviews, passRates, {
      avoid,
      shift,
      locked: waysToOpen,
    });
    return {
      candidates,
      // Reopening a named week keeps its sections even above a newer limit.
      credits: { min: 1, max: Number.POSITIVE_INFINITY },
      // A required course with no section at an accepted campus stays required: no grade. One
      // that nobody offers waits for its alternative, and is left out when it has none.
      required: accepted.required.filter(
        (code) => byCode.has(code) || counted.has(code),
      ),
      keep: KEPT,
      weights: relevantWeights(weightsFromTiers(tiers), context),
      context,
      ...sectionsByChoice(candidates, professors),
    };
  }, [
    professors,
    offering,
    catalog,
    reviews,
    passRates,
    avoid,
    shift,
    wanted,
    pinned,
    alternatives,
    tiers,
    record,
    completed,
    direct,
    campuses,
    waysToOpen,
  ]);
  /** The search as if no hour were marked "Não posso": what is on offer to this student. */
  const unblocked = useMemo<PlanRequest | null>(
    () =>
      everything && {
        ...everything,
        credits: { min: 1, max: maxCredits },
        candidates: inSearch(everything.candidates, EMPTY_WEEK, pinned),
      },
    [everything, maxCredits, pinned],
  );
  /** How many Sections the hours marked "Não posso" took out of the search (ADR 0069). */
  const removed = useMemo(
    () =>
      (unblocked?.candidates ?? [])
        .flatMap(({ sections }) => sections)
        .filter(
          ({ course, id, week }) =>
            clashes(week, blocked) && pinned[course] !== id,
        ).length,
    [unblocked, blocked, pinned],
  );
  const request = useMemo<PlanRequest | null>(() => {
    if (!everything || removed === 0) return unblocked;
    const { candidates } = everything;
    return {
      ...everything,
      credits: { min: 1, max: maxCredits },
      candidates: inSearch(candidates, blocked, pinned),
      blocked: { week: blocked, candidates, pinned },
    };
  }, [everything, unblocked, removed, blocked, pinned, maxCredits]);
  const { plan, searching, failed } = usePlan(request, spawn);
  /** The offering names win; the catalogue and the transcript name what nobody offers. */
  const names = useMemo(
    () =>
      new Map([
        ...Object.entries(record.names),
        ...[...catalog.courses.values()].map(
          ({ code, name }): [string, string] => [code, name],
        ),
        ...offering.courses.map(({ code, name }): [string, string] => [
          code,
          name,
        ]),
      ]),
    [offering, catalog, record],
  );

  /** What each alternative in the search stands in for, besides itself. */
  const replaces = useMemo(
    () =>
      new Map(
        (request?.candidates ?? []).flatMap(({ code, fulfils }) => {
          const others = (fulfils ?? []).filter((other) => other !== code);
          return others.length > 0 ? [[code, others] as const] : [];
        }),
      ),
    [request],
  );
  const covered = useMemo(
    () => new Set(request?.candidates.flatMap((c) => c.fulfils ?? []) ?? []),
    [request],
  );

  /** The alternatives the catalogue gives to what the student chose or still has to take. */
  const suggestions = useMemo(() => {
    const world = { catalog, offering, completed, direct };
    const had = haveOf({ ...world, wanted: [] });
    const codes = [
      ...new Set([...wanted.map(({ code }) => code), ...record.pending]),
    ].filter((code) => !had?.has(code) && !completed?.has(code));
    const byCourse = new Map<string, Alternative[]>();
    const unknown: string[] = [];
    const none: string[] = [];
    const items = new Map<string, Alternative>();
    for (const code of codes) {
      const found = alternativesFor(code, { ...world, wanted: codes });
      if (!found.known) unknown.push(code);
      else if (found.alternatives.length === 0) none.push(code);
      if (found.alternatives.length > 0) byCourse.set(code, found.alternatives);
      for (const alternative of found.alternatives) {
        if (!items.has(alternative.key))
          items.set(alternative.key, alternative);
      }
    }
    return { byCourse, unknown, none, items: [...items.values()] };
  }, [catalog, offering, completed, direct, wanted, record.pending]);

  // useChoices preserves the array on unrelated edits. A link, a previous visit or a
  // manual choice supplies its own array, even when its values match the degree (ADR 0058).
  const automatic = useRef<readonly string[] | null>(null);
  const waitingForDegree = !!chosenDegree && curricula.status === "loading";
  useEffect(() => {
    const held = decided.campuses;
    if (held.length && held !== automatic.current && held !== DEFAULT_CAMPUSES)
      return;
    if (!held.length && !chosenDegree) return;
    if (waitingForDegree) {
      if (held.length) choose({ campuses: [] });
      return;
    }
    // Gama belongs in a shared week, but leaves with the last example course of the tour.
    let next: readonly string[] = home.length
      ? home
      : wanted.length
        ? DEFAULT_CAMPUSES
        : [];
    // An alternative may have been accepted before the degree was read.
    for (const item of suggestions.items) {
      if (alternatives.includes(item.key))
        next = includingAlternative(next, item);
    }
    if (held.join() === next.join()) return;
    automatic.current = next;
    choose({
      campuses: next,
      pinned:
        next === campuses
          ? decided.pinned
          : pinnedWithin(
              next.length ? next : DEFAULT_CAMPUSES,
              decided.pinned,
              offering,
            ),
    });
  }, [
    decided,
    campuses,
    waitingForDegree,
    chosenDegree,
    home,
    wanted,
    alternatives,
    suggestions,
    choose,
    offering,
  ]);

  /** A short name and a colour for each course the student wants, the same on every screen. */
  const looks = useMemo(() => {
    const chosen = wanted.map(({ code }) => code);
    // An alternative takes the colour of the first course it stands in for.
    const lent = new Map(
      [...replaces].map(([code, counts]) => [code, counts[0]] as const),
    );
    const codes = [
      ...chosen,
      ...[...lent.keys()].filter((c) => !chosen.includes(c)),
    ];
    const short = shortNames(codes.map((code) => names.get(code) ?? code));
    return new Map(
      codes.map((code, i) => {
        const lead = chosen.indexOf(lent.get(code) ?? code);
        return [
          code,
          { short: short[i], color: ((lead < 0 ? i : lead) % COLORS) + 1 },
        ];
      }),
    );
  }, [wanted, names, replaces]);

  // The last plan stays on screen while a new one is searched: never with a turned-away campus,
  // nor with a class in an hour just marked "Não posso".
  const schedules = useMemo(() => {
    const offered = request?.candidates.flatMap((c) => c.sections) ?? [];
    const named = [...(selected ? [selected] : []), ...favourites].map(
      (key) => new Set(key.split("+")),
    );
    return (plan?.schedules ?? [])
      .filter(({ picks }) =>
        picks.every(
          ({ campus, week, course, id }) =>
            (campus === "unknown" || campuses.includes(campus)) &&
            (!clashes(week, blocked) || pinned[course] === id),
        ),
      )
      .map((schedule) => {
        // The search tries one section of each time; the student may have chosen another.
        for (const keys of named) {
          const picks = withSections(schedule.picks, keys, offered);
          if (picks && request) return scheduleOf(picks, request);
        }
        return schedule;
      });
  }, [plan, campuses, blocked, pinned, request, selected, favourites]);
  /** The one the student chose, while it fits. The rules tell it at once, before any search ends. */
  const chosen = useMemo(
    () =>
      selected && everything
        ? chosenSchedule(selected, everything, travelMinutes)
        : null,
    [selected, everything],
  );
  const opened = useOpenedWeek(
    choices,
    panel,
    waitingForDegree && !searching ? schedules[0] : undefined,
  );
  /** The chosen one, even when it is not among the best; else the best one. */
  const open = useMemo(
    () =>
      schedules.find((s) => scheduleKey(s) === opened) ??
      chosen ??
      (!selected && opened && everything
        ? chosenSchedule(opened, everything, travelMinutes)
        : null) ??
      schedules.at(0),
    [schedules, opened, chosen, selected, everything],
  );
  /** The hours marked "Não posso" in which the open Schedule has a class. */
  const conflict = useMemo(
    () => conflictOf(open?.picks ?? [], blocked),
    [open, blocked],
  );
  // The last screen opened on another one, as the choice no longer fits, or it has a class where
  // the student cannot be: the visit stays without the celebration, whatever changes there.
  if (panel === "ready" && picked && (!chosen || blocksIn(conflict) > 0))
    setPicked(false);
  /** A named week still has to fit the other choices and the offering. */
  const scheduleFor = (key: string) =>
    schedules.find((s) => scheduleKey(s) === key) ??
    (everything && chosenSchedule(key, everything, travelMinutes));
  const liked = new Set(favourites);
  const offeredCodes = new Set(offering.courses.map(({ code }) => code));
  const missing = wanted.filter(
    ({ code }) => !offeredCodes.has(code) && !covered.has(code),
  );
  const byCode = new Map(offering.courses.map((c) => [c.code, c]));
  const stranded = wanted.filter(({ code }) => {
    const course = byCode.get(code);
    return (
      course &&
      !record.passed.includes(code) &&
      !covered.has(code) &&
      inCampuses(course.sections, campuses).length === 0
    );
  });
  const allFull = ({ code, sections }: Candidate) =>
    !(code in pinned) && sections.every(isFull);
  /** Every section has a class in an hour marked "Não posso". */
  const emptied = wantedWhere(
    wanted,
    request?.candidates ?? [],
    ({ sections }) => sections.length === 0,
  );
  /** Every section of the course, and of what may take its place, is full. */
  const crowded = wantedWhere(
    wanted,
    unblocked?.candidates ?? [],
    allFull,
  ).filter((course) => !emptied.includes(course));
  /** There are seats, but only in the hours marked "Não posso". */
  const onlyFull = wantedWhere(
    wanted,
    request?.candidates ?? [],
    allFull,
  ).filter((course) => !crowded.includes(course) && !emptied.includes(course));
  /** Pinned by hand, these sections stay in the search in spite of the marks. */
  const pinnedInBlocked = (everything?.candidates ?? [])
    .flatMap(({ sections }) => sections)
    .filter(
      ({ course, id, week }) => pinned[course] === id && clashes(week, blocked),
    );
  const elsewhere = KNOWN_CAMPUSES.filter(
    (campus) =>
      !campuses.includes(campus) &&
      stranded.some(({ code }) =>
        byCode.get(code)?.sections.some((s) => s.campus === campus),
      ),
  );
  /** Turning a campus away lets go of the sections pinned there. */
  function chooseCampuses(next: string[]) {
    choose({ campuses: next, pinned: pinnedWithin(next, pinned, offering) });
  }
  /**
   * One mark for each hour: the new one takes the place of the other. An hour marked "Não posso"
   * does not change the week on screen, which gets a name to stay there with its notice.
   */
  function mark(at: WeekMask, as: Mark | null) {
    const avoided =
      as === "avoid" ? unite(choices.avoid, at) : subtract(choices.avoid, at);
    const showing = panel === "week" || panel === "ready";
    const named =
      as === "blocked" && showing && !selected && open
        ? scheduleKey(open)
        : null;
    if (named || avoided.join() !== choices.avoid.join())
      choose({ avoid: avoided, ...(named && { selected: named }) });
    const cannot =
      as === "blocked" ? unite(blocked, at) : subtract(blocked, at);
    if (cannot.join() === blocked.join()) return;
    saveBlocked(cannot);
    // Other weeks, another deck: the answers stay, and the cards start again.
    dealAgain();
  }
  /**
   * Accepting takes the campus of the alternative in, when no section is at an accepted one. With
   * `touched`, the student accepted it in the row of that course, which joins the list.
   */
  function accept(alternative: Alternative, touched?: string) {
    const next =
      waitingForDegree && !decided.campuses.length
        ? campuses
        : includingAlternative(campuses, alternative);
    const listed = (code: string) => wanted.some((w) => w.code === code);
    choose({
      alternatives: [...new Set([...alternatives, alternative.key])],
      // Only the course the student touched joins the list; the others are told, not added.
      wanted: (touched ? [touched] : alternative.countsFor).some(listed)
        ? wanted
        : [
            ...wanted,
            { code: touched ?? alternative.countsFor[0], required: false },
          ],
      ...(next !== campuses && { campuses: next }),
    });
  }
  /** Taking a course off the list lets go of its professors and of the alternatives left for no one. */
  function chooseWanted(next: Wanted[], accepted = alternatives) {
    const counts = (key: string) =>
      next.some(({ code }) =>
        catalog.courses
          .get(code)
          ?.equivalents?.some((list) => keyOf(list) === key),
      );
    const gone = wanted.filter(
      ({ code }) => !next.some((w) => w.code === code),
    );
    choose({
      wanted: next,
      alternatives: accepted.filter(counts),
      // Out of sight in the step, they would still go in the link.
      professors: withoutCourses(
        professors,
        gone.map(({ code }) => code),
      ),
    });
  }
  function reject(alternative: Alternative) {
    choose({ alternatives: alternatives.filter((k) => k !== alternative.key) });
  }
  const shown = new Set(schedules.map(scheduleKey));
  const hiddenFavourites = favourites.filter((key) => !shown.has(key)).length;
  const compared = comparing.flatMap(
    (key) => schedules.find((s) => scheduleKey(s) === key) ?? [],
  );

  /** Set by `go`, so that only a move made here takes the focus and the scroll. */
  const moved = useRef(false);
  useEffect(() => {
    if (!moved.current) return;
    moved.current = false;
    // After the new panel is on screen, and after a menu dialog gave its focus back.
    title.current?.focus({ preventScroll: true });
    toTop();
  }, [panel]);

  // The visit to the last screen is over, whatever took the student out of it.
  useEffect(() => {
    if (panel !== "ready") return;
    return () => setPicked(false);
  }, [panel]);

  function go(next: Panel, key = selected) {
    moved.current = next !== panel;
    // With no schedule named, the last screen opens the best one: nobody chose it.
    if (!key) setPicked(false);
    if (next === "ready" && panel !== "ready") play("found");
    // The schedule on the last screen gets a name in the address: it is still the same one after
    // the result, when the best one may be another.
    const named = next === "ready" && open ? scheduleKey(open) : null;
    choose({ panel: next, selected: key ?? named });
  }

  /** The student chose this one. On the list, a touch on the one already chosen only opens it. */
  function pickSchedule(next: "ready" | "week", key: string) {
    if (next === "ready" || key !== selected) setPicked(true);
    go(next, key);
  }

  /**
   * After the result: the granted Sections of a Schedule stay in every other one, and the rest is
   * searched again around them (ADR 0038).
   */
  function keepGranted(
    picks: readonly Section[],
    granted: ReadonlySet<string>,
  ) {
    const got = picks.filter(({ course }) => granted.has(course));
    const inSchedule = new Set(picks.map(({ course }) => course));
    const others = Object.entries(pinned).filter(
      ([code]) => !inSchedule.has(code),
    );
    const held = new Set(
      got.flatMap(({ course }) => [course, ...(replaces.get(course) ?? [])]),
    );
    moved.current = true;
    choose({
      panel: "schedules",
      selected: null,
      pinned: Object.fromEntries([
        ...others,
        ...got.map(({ course, id }) => [course, id]),
      ]),
      wanted: wanted.map((w) =>
        held.has(w.code) ? { ...w, required: true } : w,
      ),
    });
  }
  /** Zero when it is not among the ones kept. */
  const rank = open ? schedules.indexOf(open) + 1 : 0;
  return {
    /** How to start a search; the tests give one on the same thread. */
    spawn,
    offering,
    changes,
    catalog,
    reviews,
    passRates,
    reviewsPublished,
    sample,
    choices,
    choose,
    record,
    completed,
    direct,
    saveRecord,
    curricula,
    askCurricula,
    /** False while the degree, and the campuses it brings, are still being read. */
    settled:
      !waitingForDegree && (decided.campuses.length > 0 || home.length === 0),
    /** The Curriculum the student is in, once it was read, and what it still has locked. */
    degree,
    maxCredits,
    /** The campuses where the degree is given; empty when it is not known. */
    home,
    locked,
    /** The panel on screen, and the way to another one. */
    panel,
    go,
    pickSchedule,
    /** The Schedule on the last screen is the one just chosen, and not another in its place. */
    justChosen: picked && !!chosen,
    /** The title of the panel gets the focus when the panel changes. */
    title,
    names,
    looks,
    /** By code of an alternative in the search: the courses it stands in for, besides itself. */
    replaces,
    suggestions,
    accept,
    reject,
    chooseWanted,
    keepGranted,
    request,
    unblocked,
    /** The hours marked "Evitar", which only lower the score, and "Não posso" (ADR 0069). */
    avoid,
    blocked,
    mark,
    removed,
    conflict,
    plan,
    searching,
    failed,
    /** The Schedules kept, the best first, with the Sections the student chose. */
    schedules,
    open,
    scheduleFor,
    rank,
    liked,
    hiddenFavourites,
    comparing,
    setComparing,
    compared,
    missing,
    stranded,
    crowded,
    emptied,
    onlyFull,
    pinnedInBlocked,
    elsewhere,
    chooseCampuses,
  };
}

export type Workspace = ReturnType<typeof useWorkspaceState>;

const WorkspaceContext = createContext<Workspace | null>(null);

/** Where a week is already on screen: the calendar does not interrupt who is still choosing. */
const CALM: readonly Panel[] = ["week", "ready", "schedules", "compare"];

function termEnd(term: string) {
  const dates = termDates(term);
  return dates ? new Date(dates.last + "T23:59:59-03:00") : null;
}

export function WorkspaceProvider({
  term,
  spawn,
  children,
}: {
  term: Term;
  spawn?: () => Worker;
  children: ReactNode;
}) {
  const workspace = useWorkspaceState(term, spawn);
  const { taken } = workspace.record;
  const tour = useTourOn();
  return (
    <WorkspaceContext value={workspace}>
      {process.env.NEXT_PUBLIC_GRADEAR_QUESTIONNAIRE === "1" && taken && (
        <Invite
          taken={taken}
          reviewCount={workspace.reviews.count}
          termEnd={termEnd}
          calm={CALM.includes(workspace.panel) && !!workspace.open && !tour}
        />
      )}
      <SectionNewsProvider>
        <CourseNames value={workspace.names}>{children}</CourseNames>
      </SectionNewsProvider>
    </WorkspaceContext>
  );
}

export function useWorkspace(): Workspace {
  const workspace = useContext(WorkspaceContext);
  if (!workspace) throw new Error("useWorkspace outside WorkspaceProvider");
  return workspace;
}
